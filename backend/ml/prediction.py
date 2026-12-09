"""
prediction.py
-------------
Load a saved model and predict the readmission risk of one patient.

The saved preprocessing information (columns.json and fill_values.json) makes
sure the patient form uses exactly the same feature columns as training.
"""

import json
import math

import joblib
import pandas as pd

from ml.data import (
    CATEGORICAL_COLUMNS,
    FEATURES,
    MODEL_DIR,
    NUMERIC_COLUMNS,
)


def model_filename(model_name):
    """Turn a model name into its saved file name."""
    return model_name.lower().replace(" ", "_").replace("(", "").replace(")", "") + ".joblib"


def risk_category(risk_score):
    """Convert a 0-100 risk score into Low / Medium / High."""
    if risk_score <= 29:
        return "Low"
    if risk_score <= 59:
        return "Medium"
    return "High"


def load_preprocessing_files():
    """Read the column list and numeric fill values saved during training."""
    columns_file = MODEL_DIR / "columns.json"
    fill_file = MODEL_DIR / "fill_values.json"

    if not columns_file.exists() or not fill_file.exists():
        raise FileNotFoundError("Models are not trained yet. Train them first.")

    with open(columns_file, "r", encoding="utf-8") as file:
        columns = json.load(file)
    with open(fill_file, "r", encoding="utf-8") as file:
        fill_values = json.load(file)

    return columns, fill_values


def prepare_patient(patient, columns, fill_values):
    """Turn one patient dictionary into a one-row encoded DataFrame."""
    # Build a row with all expected features.
    row = {column: patient.get(column) for column in FEATURES}
    df = pd.DataFrame([row])

    # Numeric columns: convert to numbers and fill missing with train medians.
    for column in NUMERIC_COLUMNS:
        df[column] = pd.to_numeric(df[column], errors="coerce")
        df[column] = df[column].fillna(fill_values[column])

    # Categorical columns: missing becomes "Unknown".
    for column in CATEGORICAL_COLUMNS:
        df[column] = df[column].fillna("Unknown").astype(str)

    # Same one-hot encoding as training.
    df = pd.get_dummies(df, columns=CATEGORICAL_COLUMNS, dtype=int)

    # Use exactly the training columns, in the same order.
    df = df.reindex(columns=columns, fill_value=0)

    return df


def predict_patient(patient, model_name):
    """
    Predict the risk for one patient using the selected saved model.

    Returns the risk score, probability, category and a short explanation.
    """
    model_file = MODEL_DIR / model_filename(model_name)

    if not model_file.exists():
        raise FileNotFoundError(
            f"The model '{model_name}' is not trained yet. "
            "Train the models by calling POST /api/train."
        )

    model = joblib.load(model_file)
    columns, fill_values = load_preprocessing_files()
    patient_row = prepare_patient(patient, columns, fill_values)

    # predict_proba returns [[probability of 0, probability of 1]].
    probability = float(model.predict_proba(patient_row)[0][1])

    # Naive Bayes can be overconfident on this imbalanced dataset.
    # Temper its probability so the risk score is more usable.
    if model_name == "Naive Bayes":
        p = min(max(probability, 0.0001), 0.9999)
        logit = math.log(p / (1 - p))
        probability = 1 / (1 + math.exp(-logit / 8))

    risk_score = round(probability * 100, 1)
    category = risk_category(risk_score)

    explanations = {
        "Low": "The model estimates a low chance of readmission. Normal discharge care is probably enough.",
        "Medium": "The model estimates a moderate chance of readmission. A follow-up call or early appointment may help.",
        "High": "The model estimates a high chance of readmission. This patient should be prioritised for follow-up care.",
    }

    return {
        "risk_score": risk_score,
        "probability": round(probability, 4),
        "risk_category": category,
        "model": model_name,
        "explanation": explanations[category],
        "note": (
            "Low = 0-29, Medium = 30-59, High = 60-100. "
            "These are illustrative academic thresholds, not clinically validated cutoffs."
        ),
    }
