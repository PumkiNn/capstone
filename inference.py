from pathlib import Path

import joblib
import numpy as np
import pandas as pd

MODEL_PATH = Path(__file__).resolve().with_name("personality_model.pkl")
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


def load_ml_model():
    global _model
    if _model is not None:
        return _model
    if not MODEL_PATH.exists():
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
