import os
import re
import urllib.parse
import urllib.request
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

MODEL_PATH = Path(__file__).resolve().with_name("personality_model.pkl")
MODEL_FILE_ID = "1bG2HggwyiMZax3752xFOdCEr5zcSTmUu"
DEFAULT_MODEL_URL = f"https://drive.google.com/uc?export=download&id={MODEL_FILE_ID}"
MODEL_URL = os.environ.get("MODEL_URL", DEFAULT_MODEL_URL)
MIN_MODEL_SIZE_BYTES = 1024 * 1024
FEATURE_NAMES = [
    "OPN1", "OPN2", "OPN3",
    "CSN1", "CSN2", "CSN3",
    "EXT1", "EXT2", "EXT3",
    "AGR1", "AGR2", "AGR3",
    "EST1", "EST2", "EST3",
]
TRAIT_ORDER = [
    "openness",
    "conscientiousness",
    "extraversion",
    "agreeableness",
    "neuroticism",
]
CLASS_TO_TRAIT = {
    0: "openness",
    1: "conscientiousness",
    2: "extraversion",
    3: "agreeableness",
    4: "neuroticism",
}

_model = None


def model_file_is_usable():
    if not MODEL_PATH.exists() or MODEL_PATH.stat().st_size < MIN_MODEL_SIZE_BYTES:
        return False
    with MODEL_PATH.open("rb") as model_file:
        return not model_file.read(64).startswith(b"version https://git-lfs.github.com")


def google_drive_confirm_token(response):
    html = response.read().decode("utf-8", errors="ignore")
    match = re.search(r"confirm=([0-9A-Za-z_]+)", html)
    return match.group(1) if match else None


def download_model_from_drive():
    if not MODEL_URL:
        return False

    temp_path = MODEL_PATH.with_suffix(".download")
    request = urllib.request.Request(MODEL_URL, headers={"User-Agent": "TraitTracker/1.0"})
    response = urllib.request.urlopen(request, timeout=60)
    content_type = response.headers.get("Content-Type", "")
    content_disposition = response.headers.get("Content-Disposition", "")

    if "text/html" in content_type and "attachment" not in content_disposition:
        token = google_drive_confirm_token(response)
        if not token:
            return False
        parsed_url = urllib.parse.urlparse(MODEL_URL)
        params = dict(urllib.parse.parse_qsl(parsed_url.query))
        params["confirm"] = token
        confirmed_url = urllib.parse.urlunparse(parsed_url._replace(query=urllib.parse.urlencode(params)))
        request = urllib.request.Request(confirmed_url, headers={"User-Agent": "TraitTracker/1.0"})
        response = urllib.request.urlopen(request, timeout=60)

    with temp_path.open("wb") as file:
        while True:
            chunk = response.read(1024 * 1024)
            if not chunk:
                break
            file.write(chunk)

    if temp_path.stat().st_size < MIN_MODEL_SIZE_BYTES:
        temp_path.unlink(missing_ok=True)
        return False

    temp_path.replace(MODEL_PATH)
    return True


def load_ml_model():
    global _model
    if _model is not None:
        return _model
    if not model_file_is_usable():
        try:
            download_model_from_drive()
        except (OSError, urllib.error.URLError):
            return None
    if not model_file_is_usable():
        return None
    _model = joblib.load(MODEL_PATH)
    return _model


def validate_answers(answers):
    if not isinstance(answers, list) or len(answers) != 15:
        raise ValueError("Input dataset must contain exactly 15 answers.")
    for value in answers:
        if not isinstance(value, int) or value < 1 or value > 5:
            raise ValueError("All survey responses must be whole numbers from 1 to 5.")


def fallback_scores(answers):
    openness = (answers[0] + (6 - answers[1]) + answers[2]) / 15.0
    conscientiousness = (answers[3] + (6 - answers[4]) + answers[5]) / 15.0
    extraversion = (answers[6] + (6 - answers[7]) + answers[8]) / 15.0
    agreeableness = (answers[9] + (6 - answers[10]) + answers[11]) / 15.0
    neuroticism = (answers[12] + (6 - answers[13]) + answers[14]) / 15.0
    return tuple(round(score, 2) for score in [openness, conscientiousness, extraversion, agreeableness, neuroticism])


def normalize_five_scores(values):
    scores = [float(value) for value in values]
    if max(scores) > 1:
        scores = [score / 100.0 if score > 5 else score / 5.0 for score in scores]
    return tuple(round(float(np.clip(score, 0.0, 1.0)), 4) for score in scores)


def classifier_probabilities_to_scores(model, input_data):
    probabilities = model.predict_proba(input_data)[0]
    by_trait = {trait: 0.0 for trait in TRAIT_ORDER}
    for class_label, probability in zip(model.classes_, probabilities):
        trait = CLASS_TO_TRAIT.get(int(class_label), str(class_label).lower())
        if trait in by_trait:
            by_trait[trait] = float(probability)
    return tuple(round(by_trait[trait], 4) for trait in TRAIT_ORDER)


def predict_personality_traits(answers):
    validate_answers(answers)
    model = load_ml_model()

    if model is None:
        return fallback_scores(answers)

    input_data = pd.DataFrame([answers], columns=FEATURE_NAMES)

    if hasattr(model, "predict_proba") and hasattr(model, "classes_"):
        return classifier_probabilities_to_scores(model, input_data)

    prediction = np.asarray(model.predict(input_data))
    if prediction.ndim == 2 and prediction.shape[1] == 5:
        return normalize_five_scores(prediction[0])

    return fallback_scores(answers)


def get_model_status():
    model = load_ml_model()
    if model is None:
        return {
            "loaded": False,
            "model_file": str(MODEL_PATH),
            "model_url_configured": bool(MODEL_URL),
            "mode": "fallback_scoring",
        }
    return {
        "loaded": True,
        "model_file": str(MODEL_PATH),
        "model_type": type(model).__name__,
        "feature_count": int(getattr(model, "n_features_in_", len(FEATURE_NAMES))),
        "features": list(getattr(model, "feature_names_in_", FEATURE_NAMES)),
        "classes": [str(value) for value in getattr(model, "classes_", [])],
        "trait_order": TRAIT_ORDER,
        "mode": "ml_classifier_probabilities" if hasattr(model, "predict_proba") else "ml_prediction",
    }
