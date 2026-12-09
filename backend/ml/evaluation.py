"""
evaluation.py
-------------
Simple metric calculations and result saving.

Metrics used:
- Accuracy  : how many predictions were correct overall.
- Precision : of the patients we flagged, how many were really readmitted.
- Recall    : of all readmitted patients, how many did we catch? (important!)
- F1 Score  : balance between precision and recall.
- ROC-AUC   : how well the model ranks positive cases.
- Specificity: of the non-readmitted patients, how many did we correctly leave alone?
"""

import matplotlib

matplotlib.use("Agg")  # needed so charts can be saved without opening a window

import matplotlib.pyplot as plt
import numpy as np
import seaborn as sns

from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)

from ml.data import MODEL_DIR
from ml.prediction import risk_category


def evaluate_model(model_name, model, X_test, y_test):
    """Calculate all metrics for one trained model on the test set."""
    predictions = model.predict(X_test)
    probabilities = model.predict_proba(X_test)[:, 1]

    # Confusion matrix layout: [[TN, FP], [FN, TP]]
    cm = confusion_matrix(y_test, predictions)
    tn, fp, fn, tp = cm.ravel()

    specificity = tn / (tn + fp) if (tn + fp) > 0 else 0

    return {
        "model": model_name,
        "accuracy": round(float(accuracy_score(y_test, predictions)), 4),
        "precision": round(float(precision_score(y_test, predictions, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, predictions, zero_division=0)), 4),
        "f1": round(float(f1_score(y_test, predictions, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, probabilities)), 4),
        "specificity": round(float(specificity), 4),
        "confusion_matrix": cm.tolist(),
    }


def calculate_alert_analysis(y_test, probabilities):
    """
    Calculate Recall@K and Precision@K for the top 5%, 10%, 20% and 30%
    of patients (ranked by predicted risk).
    """
    y_true = np.array(y_test)
    probabilities = np.array(probabilities)

    # Sort patients from highest risk to lowest risk.
    order = np.argsort(-probabilities)
    total_readmitted = int(y_true.sum())

    results = []

    for percent in [5, 10, 20, 30]:
        k = max(int(len(y_true) * percent / 100), 1)
        top_k = order[:k]
        found = int(y_true[top_k].sum())

        recall = found / total_readmitted if total_readmitted > 0 else 0
        precision = found / k if k > 0 else 0

        results.append(
            {
                "budget": percent,
                "patients_contacted": k,
                "readmissions_found": found,
                "total_readmissions": total_readmitted,
                "recall": round(float(recall), 4),
                "precision": round(float(precision), 4),
            }
        )

    return results


def save_triage_file(test_df, probabilities):
    """Save a CSV with every test patient sorted by predicted risk."""
    triage = test_df[["encounter_id", "patient_nbr", "target"]].copy()
    triage = triage.reset_index(drop=True)

    triage["risk_score"] = (np.array(probabilities) * 100).round(1)
    triage["risk_category"] = triage["risk_score"].apply(risk_category)

    triage = triage.sort_values("risk_score", ascending=False).reset_index(drop=True)
    triage.insert(0, "rank", range(1, len(triage) + 1))

    triage.to_csv(MODEL_DIR / "triage.csv", index=False)


def save_charts(results):
    """
    Save simple report charts with Matplotlib and Seaborn.

    The website itself uses Recharts, but these images are useful in a report
    or during the viva.
    """
    model_names = [result["model"] for result in results]
    accuracy = [result["accuracy"] for result in results]
    recall = [result["recall"] for result in results]

    plt.figure(figsize=(10, 4.5))
    positions = np.arange(len(model_names))
    plt.bar(positions - 0.2, accuracy, width=0.4, label="Accuracy", color="#1e6fd9")
    plt.bar(positions + 0.2, recall, width=0.4, label="Recall", color="#f59e0b")
    plt.xticks(positions, model_names, rotation=20, ha="right")
    plt.ylim(0, 1)
    plt.ylabel("Score")
    plt.title("Model Comparison")
    plt.legend()
    plt.tight_layout()
    plt.savefig(MODEL_DIR / "model_comparison.png", dpi=120)
    plt.close()

    # A confusion matrix heatmap for the cost-sensitive model.
    for result in results:
        if result["model"] == "Cost-Sensitive Decision Tree":
            plt.figure(figsize=(4.5, 3.8))
            sns.heatmap(
                result["confusion_matrix"],
                annot=True,
                fmt="d",
                cmap="Blues",
                cbar=False,
                xticklabels=["Not readmitted", "Readmitted"],
                yticklabels=["Not readmitted", "Readmitted"],
            )
            plt.xlabel("Predicted")
            plt.ylabel("Actual")
            plt.title("Cost-Sensitive Tree - Confusion Matrix")
            plt.tight_layout()
            plt.savefig(MODEL_DIR / "confusion_matrix.png", dpi=120)
            plt.close()
