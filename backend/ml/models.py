"""
models.py
---------
Creates the three machine learning models and runs the training loop.

The three models used in this project:
1. Gaussian Naive Bayes
2. Decision Tree (Entropy)
3. Cost-Sensitive Decision Tree (class_weight={0: 1, 1: 3})
"""

import json
from datetime import datetime

import joblib

from sklearn.naive_bayes import GaussianNB
from sklearn.tree import DecisionTreeClassifier

from ml.data import (
    MODEL_DIR,
    load_data,
    prepare_features,
    split_by_patient,
)
from ml.evaluation import (
    calculate_alert_analysis,
    evaluate_model,
    save_charts,
    save_triage_file,
)
from ml.prediction import model_filename

# Short descriptions shown in the React "Models" page.
MODEL_DESCRIPTIONS = {
    "Naive Bayes": "Fast probability-based model. Simple baseline, assumes features are independent.",
    "Decision Tree (Entropy)": "Tree that splits data using information gain (entropy). Easy to understand.",
    "Cost-Sensitive Decision Tree": "Decision tree that gives readmitted patients 3x more weight to handle class imbalance.",
}

# Model used to build the patient triage list.
TRIAGE_MODEL = "Cost-Sensitive Decision Tree"


def get_models():
    """Create one fresh (untrained) copy of every model."""
    models = {
        "Naive Bayes": GaussianNB(),
        "Decision Tree (Entropy)": DecisionTreeClassifier(
            criterion="entropy",
            max_depth=8,
            min_samples_leaf=20,
            class_weight="balanced",
            random_state=42,
        ),
        "Cost-Sensitive Decision Tree": DecisionTreeClassifier(
            criterion="gini",
            max_depth=8,
            min_samples_leaf=20,
            class_weight={0: 1, 1: 3},
            random_state=42,
        ),
    }
    return models


def model_names():
    """Return the names of the three models in a fixed order."""
    return list(MODEL_DESCRIPTIONS.keys())


def train_all_models():
    """
    Train all three models, save them, evaluate them and save the results.

    This function is called by the /api/train endpoint.
    """
    # 1. Load and split the data (split is done by patient ID).
    df = load_data()
    train_df, test_df = split_by_patient(df)

    # 2. Prepare the features using only training data for medians/encoding.
    X_train, X_test, y_train, y_test = prepare_features(train_df, test_df)

    # 3. Train every model on the same training data.
    models = get_models()
    results = []

    # Give more weight to readmitted cases so Naive Bayes learns both classes better.
    sample_weight = y_train.map({0: 1, 1: 8})

    for name, model in models.items():
        print(f"Training {name}...")
        if name == "Naive Bayes":
            model.fit(X_train, y_train, sample_weight=sample_weight)
        else:
            model.fit(X_train, y_train)

        # Save the trained model so the API can load it later.
        joblib.dump(model, MODEL_DIR / model_filename(name))

        # Evaluate on the untouched test set.
        results.append(evaluate_model(name, model, X_test, y_test))

    # 4. Save the performance table for the React frontend.
    performance = {
        "trained_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "train_rows": int(len(train_df)),
        "test_rows": int(len(test_df)),
        "train_patients": int(train_df["patient_nbr"].nunique()),
        "test_patients": int(test_df["patient_nbr"].nunique()),
        "positive_rate": round(float(df["target"].mean()), 4),
        "models": results,
        "triage_model": TRIAGE_MODEL,
    }

    with open(MODEL_DIR / "performance.json", "w", encoding="utf-8") as file:
        json.dump(performance, file, indent=2)

    # 5. Use the cost-sensitive tree to rank test patients for triage.
    triage_model = models[TRIAGE_MODEL]
    probabilities = triage_model.predict_proba(X_test)[:, 1]
    save_triage_file(test_df, probabilities)

    # 6. Calculate Recall@K for the alert budget page.
    alert_analysis = calculate_alert_analysis(y_test, probabilities)
    with open(MODEL_DIR / "alert_analysis.json", "w", encoding="utf-8") as file:
        json.dump(
            {"model": TRIAGE_MODEL, "budgets": alert_analysis},
            file,
            indent=2,
        )

    # 7. Save simple Matplotlib/Seaborn charts (optional report images).
    save_charts(results)

    return performance
