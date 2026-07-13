import os
import numpy as np

MODEL_PATH = "personality_model.pkl"


def load_ml_model():
    """Attempts to load a trained model file if available."""
    if os.path.exists(MODEL_PATH):
        try:
            import joblib
            return joblib.load(MODEL_PATH)
        except Exception as e:
            print(f"[WARNING] Failed to load serialized model: {e}")
    return None


def predict_personality_traits(answers):
    """
    Validates, preprocesses, and processes 15 survey answers.
    Maps the 15 items evenly across the Big Five dimensions (3 questions per trait):
    - Extraversion (E): Questions 0, 5, 10
    - Neuroticism (N): Questions 1, 6, 11
    - Agreeableness (A): Questions 2, 7, 12
    - Conscientiousness (C): Questions 3, 8, 13
    - Openness (O): Questions 4, 9, 14
    """
    # 1. Server-Side Strict Validation
    if not isinstance(answers, list) or len(answers) != 15:
        raise ValueError("Input dataset must contain exactly 15 elements.")

    for val in answers:
        if not isinstance(val, int) or val < 1 or val > 5:
            raise ValueError("All survey responses must be integers scaled from 1 to 5 (Likert scale).")

    # 2. Check for an exported model
    model = load_ml_model()

    if model is not None:
        input_data = np.array(answers).reshape(1, -1)
        predictions = model.predict(input_data)[0]
        o, c, e, a, n = [float(np.clip(p / 5.0 if p > 1.0 else p, 0.0, 1.0)) for p in predictions]
        return o, c, e, a, n

    # 3. Psychometric Fallback
    e_raw = (answers[0] + (6 - answers[5]) + answers[10]) / 15.0
    n_raw = (answers[1] + (6 - answers[6]) + answers[11]) / 15.0
    a_raw = ((6 - answers[2]) + answers[7] + answers[12]) / 15.0
    c_raw = (answers[3] + answers[8] + (6 - answers[13])) / 15.0
    o_raw = (answers[4] + answers[9] + answers[14]) / 15.0

    return round(o_raw, 2), round(c_raw, 2), round(e_raw, 2), round(a_raw, 2), round(n_raw, 2)
