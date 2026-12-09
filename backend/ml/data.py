"""
data.py
-------
Simple functions to load the diabetes dataset and prepare it for ML.

Steps:
1. Read the CSV file.
2. Treat "?" as a missing value.
3. Convert the target column into 0/1.
4. Fill missing values and one-hot encode categorical columns.
5. Split the data by patient ID so one patient is not in both train and test.
"""

import json
from pathlib import Path

import pandas as pd
from sklearn.model_selection import train_test_split

# ---------------------------------------------------------------------------
# FILE PATHS
# ---------------------------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent.parent      # backend/
DATASET_PATH = BASE_DIR / "dataset" / "diabetic_data.csv"
MODEL_DIR = BASE_DIR / "saved_models"

# ---------------------------------------------------------------------------
# FEATURES USED BY THE MODELS
# ---------------------------------------------------------------------------
# These columns are known at the time of discharge, so they are safe to use.
CATEGORICAL_COLUMNS = [
    "race",
    "gender",
    "age",
    "admission_type_id",
    "discharge_disposition_id",
    "admission_source_id",
    "max_glu_serum",
    "A1Cresult",
    "insulin",
    "change",
    "diabetesMed",
]

NUMERIC_COLUMNS = [
    "time_in_hospital",
    "num_lab_procedures",
    "num_procedures",
    "num_medications",
    "number_outpatient",
    "number_emergency",
    "number_inpatient",
    "number_diagnoses",
]

FEATURES = CATEGORICAL_COLUMNS + NUMERIC_COLUMNS

# Age groups in their natural order (used by charts and the form).
AGE_ORDER = [
    "[0-10)", "[10-20)", "[20-30)", "[30-40)", "[40-50)",
    "[50-60)", "[60-70)", "[70-80)", "[80-90)", "[90-100)",
]

# Friendly names for the coded hospital columns (from IDs_mapping.csv).
ID_LABELS = {
    "admission_type_id": {
        "1": "Emergency", "2": "Urgent", "3": "Elective", "4": "Newborn",
        "5": "Not Available", "6": "NULL", "7": "Trauma Center",
        "8": "Not Mapped",
    },
    "discharge_disposition_id": {
        "1": "Home", "2": "Another short term hospital",
        "3": "Skilled Nursing Facility", "4": "Intermediate Care Facility",
        "5": "Another inpatient care institution", "6": "Home with home health",
        "7": "Left against medical advice", "8": "Home with Home IV provider",
        "9": "Admitted as inpatient here", "10": "Neonate to another hospital",
        "12": "Still patient / outpatient services",
        "15": "Medicare swing bed", "16": "Another institution (outpatient)",
        "17": "This institution (outpatient)", "18": "NULL",
        "22": "Rehab facility", "23": "Long term care hospital",
        "24": "Nursing facility (Medicaid)", "25": "Not Mapped",
        "26": "Unknown / Invalid", "27": "Federal health care facility",
        "28": "Psychiatric hospital / unit", "29": "Critical Access Hospital",
        "30": "Other health care institution",
    },
    "admission_source_id": {
        "1": "Physician referral", "2": "Clinic referral", "3": "HMO referral",
        "4": "Transfer from hospital", "5": "Transfer from nursing facility",
        "6": "Transfer from health care facility", "7": "Emergency room",
        "8": "Court / law enforcement", "9": "Not available",
        "10": "Critical access hospital", "11": "Normal delivery",
        "12": "Premature delivery", "13": "Sick baby", "14": "Extramural birth",
        "15": "Not available", "17": "NULL", "18": "Another home health agency",
        "19": "Readmission to home health agency", "20": "Not mapped",
        "21": "Unknown / invalid", "22": "Hospital inpatient transfer",
        "23": "Born inside this hospital", "24": "Born outside this hospital",
        "25": "Ambulatory surgery center", "26": "Hospice",
    },
}


def load_raw_data():
    """Read the CSV exactly as it is (only '?' becomes missing)."""
    if not DATASET_PATH.exists():
        raise FileNotFoundError(
            f"Dataset not found at {DATASET_PATH}. Download diabetic_data.csv "
            "from the UCI repository and place it in backend/dataset/."
        )
    return pd.read_csv(DATASET_PATH, na_values=["?"], low_memory=False)


def load_data():
    """
    Load and clean the data, then return a simple DataFrame with:
    encounter_id, patient_nbr, target and the model features.
    """
    df = load_raw_data()

    # Keep only rows with a valid target.
    df = df[df["readmitted"].isin(["NO", ">30", "<30"])].copy()

    # Remove patients who died or went to hospice: they cannot be readmitted.
    df = df[~df["discharge_disposition_id"].isin([11, 13, 14, 19, 20, 21])]

    # Remove the 3 records with an invalid gender.
    df = df[df["gender"].isin(["Male", "Female"])].copy()

    # Convert the target: <30 days = 1, everything else = 0.
    df["target"] = (df["readmitted"] == "<30").astype(int)

    # Make categorical values clean strings. Missing values become "Unknown".
    for column in CATEGORICAL_COLUMNS:
        values = df[column].astype("string").str.strip().fillna("Unknown")
        df[column] = values.astype(str)

    # Keep only the identifier columns, the target and the model features.
    df = df[["encounter_id", "patient_nbr", "target"] + FEATURES]

    return df.reset_index(drop=True)


def split_by_patient(df):
    """
    Split the data into train and test, keeping each patient in only one side.

    We split the *patient IDs* first, then select all encounters of those
    patients. This is the simplest way to avoid leaking one patient's records
    into both sets.
    """
    patient_ids = df["patient_nbr"].unique()

    train_ids, test_ids = train_test_split(
        patient_ids, test_size=0.2, random_state=42
    )

    train_df = df[df["patient_nbr"].isin(train_ids)].copy()
    test_df = df[df["patient_nbr"].isin(test_ids)].copy()

    return train_df, test_df


def prepare_features(train_df, test_df):
    """
    Fill missing values, one-hot encode categorical columns, and return
    ready-to-use NumPy/Pandas inputs for Scikit-learn.

    Important: medians and dummy columns are learned from the TRAINING data
    only, then applied to the test data. This avoids data leakage.
    """
    X_train = train_df[FEATURES].copy()
    X_test = test_df[FEATURES].copy()

    # Fill numeric missing values with the training median.
    fill_values = {}
    for column in NUMERIC_COLUMNS:
        median = float(X_train[column].median())
        fill_values[column] = median
        X_train[column] = X_train[column].fillna(median)
        X_test[column] = X_test[column].fillna(median)

    # Fill categorical missing values with "Unknown".
    for column in CATEGORICAL_COLUMNS:
        X_train[column] = X_train[column].fillna("Unknown")
        X_test[column] = X_test[column].fillna("Unknown")

    # One-hot encoding: turn each category into a 0/1 column.
    X_train = pd.get_dummies(X_train, columns=CATEGORICAL_COLUMNS, dtype=int)
    X_test = pd.get_dummies(X_test, columns=CATEGORICAL_COLUMNS, dtype=int)

    # The test set can have a category that never appeared in training.
    # Reindex makes both sets use exactly the same columns, in the same order.
    X_test = X_test.reindex(columns=X_train.columns, fill_value=0)

    # Save the column list and fill values so prediction uses the same schema.
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    with open(MODEL_DIR / "columns.json", "w", encoding="utf-8") as file:
        json.dump(list(X_train.columns), file, indent=2)
    with open(MODEL_DIR / "fill_values.json", "w", encoding="utf-8") as file:
        json.dump(fill_values, file, indent=2)

    return X_train, X_test, train_df["target"], test_df["target"]


def get_form_options(df):
    """
    Build the dropdown options and numeric limits for the React form.
    Everything comes from the real dataset.
    """
    options = {}

    for column in CATEGORICAL_COLUMNS:
        values = df[column].fillna("Unknown").astype(str).unique().tolist()

        # Show age groups in a sensible order.
        if column == "age":
            values = [age for age in AGE_ORDER if age in values]
        elif column in ID_LABELS:
            values = sorted(values, key=lambda value: int(value))
        else:
            values = sorted(values)

        labels = ID_LABELS.get(column, {})
        options[column] = [
            {
                "value": value,
                "label": f"{value} - {labels[value]}"
                if value in labels
                else value,
            }
            for value in values
        ]

    # Numeric limits and a sensible default value (the median).
    numeric_ranges = {}
    for column in NUMERIC_COLUMNS:
        numeric_ranges[column] = {
            "min": int(df[column].min()),
            "max": int(df[column].max()),
            "default": int(df[column].median()),
        }

    return {"selects": options, "numbers": numeric_ranges}
