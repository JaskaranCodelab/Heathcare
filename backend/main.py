"""
main.py
-------
Very simple FastAPI backend that connects the React website to the ML files.

Run it from the backend folder with:
    uvicorn main:app --reload
"""

import json
from functools import lru_cache
from typing import Any, Dict

import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from ml.data import (
    AGE_ORDER,
    DATASET_PATH,
    FEATURES,
    ID_LABELS,
    MODEL_DIR,
    NUMERIC_COLUMNS,
    get_form_options,
    load_data,
    load_raw_data,
)
from ml.models import MODEL_DESCRIPTIONS, TRIAGE_MODEL, train_all_models
from ml.prediction import model_filename, predict_patient

app = FastAPI(title="Healthcare Readmission Risk API")

# Allow the React development server to call this API.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class PredictRequest(BaseModel):
    model_name: str = Field(..., min_length=1)
    patient: Dict[str, Any]


# Approximate risk bands for the demo. The saved triage scores are filtered to
# these ranges so a demo is clearly low, medium or high without showing an
# exact 0, 50 or 100.
DEMO_RISK_RANGES = {
    "Low": (8.0, 28.0),
    "Medium": (33.0, 57.0),
    "High": (65.0, 95.0),
}


# ---------------------------------------------------------------------------
# SMALL CACHE HELPERS (so we do not read the CSV on every request)
# ---------------------------------------------------------------------------
@lru_cache(maxsize=1)
def cleaned_data():
    return load_data()


@lru_cache(maxsize=1)
def raw_data():
    return load_raw_data()


def require_dataset():
    if not DATASET_PATH.exists():
        raise HTTPException(
            status_code=503,
            detail=(
                "Dataset not found. Download diabetic_data.csv from the UCI "
                "repository and place it in backend/dataset/."
            ),
        )


def read_performance():
    file = MODEL_DIR / "performance.json"
    if not file.exists():
        return {"trained": False, "models": []}
    with open(file, "r", encoding="utf-8") as handle:
        return json.load(handle)


def age_chart_data(df):
    counts = df["age"].value_counts().reindex(AGE_ORDER).fillna(0)
    return [
        {"age": age.replace("[", "").replace(")", ""), "count": int(count)}
        for age, count in counts.items()
    ]


def target_chart_data(df):
    readmitted = int((df["target"] == 1).sum())
    not_readmitted = int((df["target"] == 0).sum())
    return [
        {"name": "Not readmitted", "value": not_readmitted},
        {"name": "Readmitted <30 days", "value": readmitted},
    ]


# ---------------------------------------------------------------------------
# API ENDPOINTS
# ---------------------------------------------------------------------------
@app.get("/")
def home():
    return {"message": "Healthcare Readmission Risk API", "docs": "/docs"}


@app.get("/api/dashboard")
def dashboard():
    require_dataset()
    raw = raw_data()
    df = cleaned_data()
    performance = read_performance()

    readmitted = int((df["target"] == 1).sum())
    not_readmitted = int((df["target"] == 0).sum())

    return {
        "dataset": {
            "total_records": int(len(raw)),
            "total_patients": int(raw["patient_nbr"].nunique()),
            "cleaned_records": int(len(df)),
            "readmitted": readmitted,
            "not_readmitted": not_readmitted,
            "readmission_rate": round(readmitted / len(df) * 100, 1),
        },
        "target_chart": target_chart_data(df),
        "age_chart": age_chart_data(df),
        "models": {
            "trained": bool(performance.get("models")),
            "trained_at": performance.get("trained_at"),
            "performance": performance.get("models", []),
            "triage_model": performance.get("triage_model", TRIAGE_MODEL),
        },
    }


@app.get("/api/dataset")
def dataset():
    require_dataset()
    raw = raw_data()
    df = cleaned_data()

    # Only a few friendly columns for the preview table.
    preview_columns = [
        "encounter_id", "age", "gender", "race",
        "time_in_hospital", "num_medications", "number_inpatient", "readmitted",
    ]
    preview = json.loads(
        raw[preview_columns].head(8).to_json(orient="records")
    )

    # Missing values in the raw file.
    missing = []
    for column in raw.columns:
        count = int(raw[column].isna().sum())
        if count > 0:
            missing.append(
                {
                    "column": column,
                    "missing": count,
                    "percent": round(count / len(raw) * 100, 1),
                }
            )
    missing.sort(key=lambda item: item["missing"], reverse=True)

    # Admission type chart with readable labels.
    admission_labels = ID_LABELS["admission_type_id"]
    admission_counts = df["admission_type_id"].value_counts()
    admission_chart = [
        {
            "name": admission_labels.get(str(value), str(value)),
            "count": int(count),
        }
        for value, count in admission_counts.items()
    ]

    return {
        "rows": int(len(raw)),
        "columns": int(raw.shape[1]),
        "patients": int(raw["patient_nbr"].nunique()),
        "cleaned_rows": int(len(df)),
        "preview": preview,
        "missing": missing,
        "target_chart": target_chart_data(df),
        "age_chart": age_chart_data(df),
        "admission_chart": admission_chart,
        "options": get_form_options(df),
    }


@app.get("/api/models")
def models():
    performance = read_performance()
    scores = {item["model"]: item for item in performance.get("models", [])}

    model_list = []
    for name, description in MODEL_DESCRIPTIONS.items():
        file_exists = (MODEL_DIR / model_filename(name)).exists()
        model_info = {
            "name": name,
            "description": description,
            "trained": file_exists,
        }

        # Add accuracy and recall if results are available.
        if name in scores:
            model_info["accuracy"] = scores[name]["accuracy"]
            model_info["recall"] = scores[name]["recall"]

        model_list.append(model_info)

    return {
        "models": model_list,
        "trained": all(item["trained"] for item in model_list) and bool(scores),
    }


@app.get("/api/performance")
def performance():
    data = read_performance()
    if not data.get("models"):
        return {"trained": False, "models": []}
    return {"trained": True, **data}


@app.post("/api/train")
def train():
    require_dataset()

    try:
        result = train_all_models()
        return {"message": "All three models trained successfully.", "performance": result}
    except Exception as error:  # show a clear error to the frontend
        raise HTTPException(status_code=500, detail=f"Training failed: {error}")


@app.get("/api/demo-patient")
def demo_patient(level: str = Query("Low")):
    """Return a random real test-set patient from a low/medium/high risk band."""
    if level not in DEMO_RISK_RANGES:
        raise HTTPException(
            status_code=400,
            detail="Level must be Low, Medium or High.",
        )

    require_dataset()
    triage_file = MODEL_DIR / "triage.csv"
    if not triage_file.exists():
        raise HTTPException(
            status_code=503,
            detail="Demo patients are not available until the models have been trained.",
        )

    triage_df = pd.read_csv(triage_file)
    low, high = DEMO_RISK_RANGES[level]
    candidates = triage_df[
        (triage_df["risk_category"] == level)
        & (triage_df["risk_score"] >= low)
        & (triage_df["risk_score"] <= high)
    ]
    if candidates.empty:
        candidates = triage_df[triage_df["risk_category"] == level]
    if candidates.empty:
        raise HTTPException(
            status_code=404,
            detail=f"No demo patient found for the {level} risk band.",
        )

    # Pick a distinct score first, then a row. This stops common tree leaves
    # (for example 20.9) from dominating every random demo.
    score = candidates["risk_score"].drop_duplicates().sample(n=1).iloc[0]
    row = candidates[candidates["risk_score"] == score].sample(n=1).iloc[0]
    df = cleaned_data()
    record = df[df["encounter_id"] == int(row["encounter_id"])]
    if record.empty:
        raise HTTPException(
            status_code=404,
            detail="The selected demo patient was not found in the cleaned dataset.",
        )

    values = record.iloc[0]
    patient = {
        column: int(values[column]) if column in NUMERIC_COLUMNS else str(values[column])
        for column in FEATURES
    }

    return {"level": level, "patient": patient}


@app.post("/api/predict")
def predict(request: PredictRequest):
    if request.model_name not in MODEL_DESCRIPTIONS:
        raise HTTPException(status_code=400, detail="Unknown model name.")

    try:
        return predict_patient(request.patient, request.model_name)
    except FileNotFoundError as error:
        raise HTTPException(status_code=404, detail=str(error))
    except Exception as error:
        raise HTTPException(status_code=400, detail=f"Could not predict: {error}")


@app.get("/api/triage")
def triage(
    risk: str = Query("All"),
    limit: int = Query(100, ge=1, le=5000),
):
    file = MODEL_DIR / "triage.csv"
    if not file.exists():
        return {
            "trained": False,
            "summary": {"total": 0, "High": 0, "Medium": 0, "Low": 0},
            "count": 0,
            "patients": [],
        }

    df = pd.read_csv(file)

    summary = {
        "total": int(len(df)),
        "High": int((df["risk_category"] == "High").sum()),
        "Medium": int((df["risk_category"] == "Medium").sum()),
        "Low": int((df["risk_category"] == "Low").sum()),
    }

    if risk != "All":
        if risk not in ("High", "Medium", "Low"):
            raise HTTPException(status_code=400, detail="Risk must be All, High, Medium or Low.")
        df = df[df["risk_category"] == risk]

    count = int(len(df))
    rows = json.loads(
        df.head(limit)[
            ["rank", "encounter_id", "risk_score", "risk_category"]
        ].to_json(orient="records")
    )

    return {
        "trained": True,
        "summary": summary,
        "count": count,
        "patients": rows,
    }


@app.get("/api/alert-analysis")
def alert_analysis():
    file = MODEL_DIR / "alert_analysis.json"
    if not file.exists():
        return {"trained": False, "budgets": []}

    with open(file, "r", encoding="utf-8") as handle:
        data = json.load(handle)

    return {"trained": True, **data}
