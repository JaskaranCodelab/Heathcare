# Model 3: Cost-Sensitive Decision Tree

import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score, confusion_matrix

df = pd.read_csv("backend/dataset/diabetic_data.csv", na_values=["?"], low_memory=False)

df = df[df["readmitted"].isin(["NO", ">30", "<30"])].copy()
df = df[~df["discharge_disposition_id"].isin([11, 13, 14, 19, 20, 21])]
df = df[df["gender"].isin(["Male", "Female"])].copy()
df["target"] = (df["readmitted"] == "<30").astype(int)

categorical_columns = [
    "race", "gender", "age", "admission_type_id", "discharge_disposition_id",
    "admission_source_id", "max_glu_serum", "A1Cresult", "insulin", "change", "diabetesMed"
]

numeric_columns = [
    "time_in_hospital", "num_lab_procedures", "num_procedures", "num_medications",
    "number_outpatient", "number_emergency", "number_inpatient", "number_diagnoses"
]

features = categorical_columns + numeric_columns

for col in categorical_columns:
    df[col] = df[col].astype("string").str.strip().fillna("Unknown").astype(str)

df = df[["encounter_id", "patient_nbr", "target"] + features].reset_index(drop=True)

patient_ids = df["patient_nbr"].unique()
train_ids, test_ids = train_test_split(patient_ids, test_size=0.2, random_state=42)

train_df = df[df["patient_nbr"].isin(train_ids)].copy()
test_df = df[df["patient_nbr"].isin(test_ids)].copy()

X_train = train_df[features].copy()
X_test = test_df[features].copy()
y_train = train_df["target"]
y_test = test_df["target"]

for col in numeric_columns:
    median_value = X_train[col].median()
    X_train[col] = X_train[col].fillna(median_value)
    X_test[col] = X_test[col].fillna(median_value)

for col in categorical_columns:
    X_train[col] = X_train[col].fillna("Unknown")
    X_test[col] = X_test[col].fillna("Unknown")

X_train = pd.get_dummies(X_train, columns=categorical_columns, dtype=int)
X_test = pd.get_dummies(X_test, columns=categorical_columns, dtype=int)
X_test = X_test.reindex(columns=X_train.columns, fill_value=0)

model = DecisionTreeClassifier(criterion="gini", max_depth=8, class_weight={0: 1, 1: 3}, random_state=42)
model.fit(X_train, y_train)

pred = model.predict(X_test)
prob = model.predict_proba(X_test)[:, 1]

print("Cost-Sensitive Decision Tree")
print("Accuracy:", accuracy_score(y_test, pred))
print("Precision:", precision_score(y_test, pred, zero_division=0))
print("Recall:", recall_score(y_test, pred, zero_division=0))
print("F1:", f1_score(y_test, pred, zero_division=0))
print("ROC AUC:", roc_auc_score(y_test, prob))
print("Confusion Matrix:")
print(confusion_matrix(y_test, pred))

sample_patient = X_test.iloc[[0]]
sample_prob = model.predict_proba(sample_patient)[0][1]
sample_score = round(sample_prob * 100, 1)

if sample_score <= 29:
    sample_risk = "Low"
elif sample_score <= 59:
    sample_risk = "Medium"
else:
    sample_risk = "High"

print("Sample Prediction")
print("Risk Score:", sample_score)
print("Risk Category:", sample_risk)
