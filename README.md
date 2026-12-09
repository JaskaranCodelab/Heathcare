# Healthcare Readmission Risk Stratification

A B.Tech machine learning project that estimates whether a diabetes patient
will be **readmitted within 30 days** of discharge, using the public
**UCI Diabetes 130-US Hospitals (1999–2008)** dataset.

The project has a **React + Vite frontend** and a **FastAPI backend**. All
machine learning is written in simple, student-level Python with Pandas,
NumPy, Scikit-learn, Matplotlib, Seaborn and Joblib.

> **Important:** this is an academic demo. It is not a medical device, has not
> been clinically validated, and must not be used for real patient decisions.

---

## 1. Project structure

```
healthcare/
│
├── backend/
│   ├── main.py                     # FastAPI endpoints (connector only)
│   ├── requirements.txt
│   ├── dataset/
│   │   ├── diabetic_data.csv       # real UCI dataset (already included)
│   │   └── IDs_mapping.csv
│   ├── ml/
│   │   ├── __init__.py
│   │   ├── data.py                 # loading, cleaning, split, encoding
│   │   ├── models.py               # the three models + training loop
│   │   ├── prediction.py           # predict one patient
│   │   └── evaluation.py           # metrics, triage file, alert analysis
│   └── saved_models/               # trained models + results (generated)
│
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js              # /api proxy → http://127.0.0.1:8000
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css
│       ├── components/
│       │   ├── Sidebar.jsx
│       │   ├── Navbar.jsx
│       │   ├── StatCard.jsx
│       │   ├── RiskResult.jsx
│       │   └── Feedback.jsx
│       ├── pages/
│       │   ├── Dashboard.jsx
│       │   ├── Prediction.jsx
│       │   └── About.jsx
│       └── services/
│           └── api.js
│
└── README.md
```

---

## 2. How to run the project (VS Code on Windows)

Open **two terminals** in VS Code.

### Terminal 1 — Backend

```bat
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

The API runs at **http://127.0.0.1:8000**.
Interactive API docs: **http://127.0.0.1:8000/docs**.

### Terminal 2 — Frontend

```bat
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

> Keep the backend terminal running while using the website. The Vite dev
> server forwards `/api` requests to `http://127.0.0.1:8000`.

### First-time note

Trained models and results are already included in `backend/saved_models/`, so
the website works immediately. The UI no longer includes a training page; to
retrain from scratch, call `POST /api/train` from the interactive API docs
(http://127.0.0.1:8000/docs). It can take 1–3 minutes and never runs
automatically.

---

## 3. Dataset

**Source:** [UCI Machine Learning Repository — Diabetes 130-US Hospitals for
years 1999–2008](https://archive.ics.uci.edu/dataset/296/diabetes+130+us+hospitals+for+years+1999+2008)

The real `diabetic_data.csv` (about 19 MB, 101,766 rows, 50 columns) is already
in `backend/dataset/`. If you need to download it again:

1. Open the UCI link above and download the ZIP file.
2. Extract it. You will get a folder named `dataset_diabetes/`.
3. Copy `dataset_diabetes/diabetic_data.csv` into `backend/dataset/`.
4. Optionally copy `IDs_mapping.csv` as well (used for readable labels).

Do **not** rename the file. The backend expects:

```
backend/dataset/diabetic_data.csv
```

The project does not create fake data. If the CSV is missing, the API returns a
clear error telling you where to place it.

### Target column

| Original `readmitted` | New target |
| --------------------- | ---------- |
| `<30`                 | `1`        |
| `>30`                 | `0`        |
| `NO`                  | `0`        |

Rows with an invalid target are removed. Patients who died or were discharged
to hospice are also removed because they cannot be readmitted.

---

## 4. Machine learning approach (simple on purpose)

### Data cleaning — `backend/ml/data.py`

1. `pd.read_csv(..., na_values=["?"])` — `?` becomes a missing value.
2. Keep only valid target rows and valid genders.
3. Remove hospice/death discharge dispositions.
4. Build the 0/1 target.
5. Keep `encounter_id`, `patient_nbr`, `target` and the 19 model features.

### Avoiding data leakage

- The train/test split is done **by patient ID** first, so one patient's
  encounters cannot appear in both sets.
- `encounter_id` and `patient_nbr` are **never used as model inputs**.
- Numeric medians and one-hot columns are learned from the **training data
  only**, then applied to the test data.
- The test set is untouched until final evaluation.

### Features used (19)

**Categorical (11):** `race`, `gender`, `age`, `admission_type_id`,
`discharge_disposition_id`, `admission_source_id`, `max_glu_serum`,
`A1Cresult`, `insulin`, `change`, `diabetesMed`

**Numeric (8):** `time_in_hospital`, `num_lab_procedures`, `num_procedures`,
`num_medications`, `number_outpatient`, `number_emergency`,
`number_inpatient`, `number_diagnoses`

Missing numeric values are filled with the training median. Missing
categorical values become `"Unknown"`. Categorical columns are one-hot encoded
with `pd.get_dummies`, and the test/prediction data is reindexed to the exact
training columns.

### Quick prediction form

To keep the demo fast to use, the Patient Prediction page asks only for the
**eight highest-importance features** of the cost-sensitive tree:

`number_inpatient`, `discharge_disposition_id`, `age`, `time_in_hospital`,
`number_emergency`, `num_lab_procedures`, `num_medications`,
`number_diagnoses`

The other eleven features are pre-filled with the training median or the most
common category inside a collapsed **Advanced details** section. They can still
be edited, and all 19 features are always sent to the model, so the prediction
stays consistent with training.

A **Demo** button next to the page title opens three presets — **Low**,
**Medium** and **High** risk. Each preset asks the API for a **random** real,
de-identified test-set encounter from an approximate risk band, fills every
field and switches to the cost-sensitive tree, but it does **not** run the
prediction. Click **Predict readmission risk** to see the result. This is useful
for demonstrating each risk band during a viva without always showing the same
score.

### The three models — `backend/ml/models.py`

| # | Model | Definition |
| - | ----- | ---------- |
| 1 | Naive Bayes | `GaussianNB()` |
| 2 | Decision Tree (Entropy) | `DecisionTreeClassifier(criterion="entropy", max_depth=8, random_state=42)` |
| 3 | Cost-Sensitive Decision Tree | `DecisionTreeClassifier(criterion="gini", max_depth=8, class_weight={0: 1, 1: 3}, random_state=42)` |

The trees use `max_depth=8` and `random_state=42` for stable, repeatable
results. Their evaluation is done with basic Scikit-learn metrics.

---

## 5. Actual results (real test set)

Data split: **79,454 training encounters / 19,886 test encounters**,
**55,989 training patients / 13,998 test patients**. Positive rate in the
cleaned data: **11.4%**.

These numbers were produced by the included trained models on the untouched
test set:

| Model | Accuracy | Precision | Recall | F1 | ROC-AUC | Specificity |
| ----- | -------- | --------- | ------ | -- | ------- | ----------- |
| Naive Bayes | 0.131 | 0.116 | 0.985 | 0.207 | 0.624 | 0.020 |
| Decision Tree (Gini) | 0.883 | 0.429 | 0.037 | 0.068 | 0.643 | 0.994 |
| Decision Tree (Entropy) | 0.884 | 0.448 | 0.042 | 0.076 | 0.639 | 0.993 |
| Voting Classifier | 0.872 | 0.338 | 0.114 | 0.171 | 0.644 | 0.971 |
| Cost-Sensitive Decision Tree | 0.872 | 0.346 | 0.130 | 0.189 | 0.641 | 0.968 |

**What this tells us:** readmission is rare, so accuracy is misleading. Naive
Bayes predicts almost everyone as readmitted (very high recall, very low
specificity). The plain trees are accurate but miss most readmissions. The
cost-sensitive tree is a better compromise and is used for the triage list.

### Alert budget results (Cost-Sensitive Decision Tree)

| Budget | Patients contacted | Readmissions found | Recall | Precision |
| ------ | ------------------ | ------------------ | ------ | --------- |
| Top 5% | 994 | 332 / 2,290 | 14.5% | 33.4% |
| Top 10% | 1,988 | 524 / 2,290 | 22.9% | 26.4% |
| Top 20% | 3,977 | 842 / 2,290 | 36.8% | 21.2% |
| Top 30% | 5,965 | 1,109 / 2,290 | 48.4% | 18.6% |

### Risk categories (illustrative academic thresholds)

| Score | Category |
| ----- | -------- |
| 0–29 | Low Risk |
| 30–59 | Medium Risk |
| 60–100 | High Risk |

These cutoffs are **not clinically validated**. They exist only to make the
student project easy to demonstrate.

---

## 6. Website pages

| Page | What it shows |
| ---- | ------------- |
| **Dashboard** | Raw dataset totals, cleaned counts, readmission chart and age chart |
| **Patient Prediction** | 8 key questions (11 advanced fields pre-filled), Low/Medium/High demo presets that fill the form, model dropdown, gauge with risk score, explanation |
| **About Project** | Introduction, objectives, algorithms, technologies, limitations, future scope |

Charts use **Recharts** and display real data from the API. Matplotlib and
Seaborn are also used in Python to save report images
(`model_comparison.png`, `confusion_matrix.png`).

---

## 7. API endpoints

| Method | Endpoint | Purpose |
| ------ | -------- | ------- |
| GET | `/api/dashboard` | Dataset totals, charts, training status |
| POST | `/api/predict` | Predict one patient: `{ "model_name": "...", "patient": { ... } }` |
| POST | `/api/train` | Train all three models and save results |
| GET | `/api/models` | Model names, descriptions, trained status |
| GET | `/api/demo-patient?level=Low` | Random real test patient from a Low/Medium/High band (form fill only) |
| GET | `/api/performance` | Full metrics for all models |
| GET | `/api/dataset` | Preview, missing values, chart data, form options |
| GET | `/api/triage?risk=High&limit=100` | Ranked test patients, optional filter |
| GET | `/api/alert-analysis` | Recall/precision at 5/10/20/30% budgets |

FastAPI only connects the frontend to the ML files in `backend/ml/`. The ML
algorithms are not written inside `main.py`.

---

## 8. Saved files

After training, `backend/saved_models/` contains:

- `*.joblib` — one saved model per algorithm
- `columns.json` — exact one-hot column order used in training
- `fill_values.json` — training medians for numeric features
- `performance.json` — all metrics and confusion matrices
- `triage.csv` — every test patient sorted by risk
- `alert_analysis.json` — Recall@K / Precision@K results
- `model_comparison.png`, `confusion_matrix.png` — report images

---

## 9. Common problems

**`ModuleNotFoundError: No module named 'ml'`**
Run `uvicorn main:app --reload` from inside the `backend` folder, not from the
project root.

**Predictions fail with “model is not trained yet”**
Call `POST /api/train` from the interactive API docs to train the models.

**The frontend loads but API calls fail**
Make sure the backend is running on port `8000`. The Vite proxy is configured
in `frontend/vite.config.js`.

**Port already in use**
Stop the other process, or run the backend on another port and update the proxy
target in `vite.config.js`.

**Dataset not found**
Place the real `diabetic_data.csv` in `backend/dataset/`. The project never
creates synthetic data.

**A `StarletteDeprecationWarning` appears in the backend terminal**
It is a harmless dependency warning and does not affect the project.

---

## 10. Limitations and future scope

### Limitations

- The dataset is old (1999–2008) and comes from US hospitals, so patterns may
  not transfer to modern or Indian hospitals.
- Readmission is rare (~11%), which makes high recall and high precision hard
  to achieve together with simple models.
- Only basic cleaning and one-hot encoding are used — no advanced feature
  engineering.
- The risk thresholds are arbitrary academic cutoffs.
- The project is a learning demo, not a clinical tool.

### Future scope

- Probability calibration and threshold tuning.
- Simple feature engineering (for example, previous visits per year).
- Feature-importance or SHAP explanations for each patient.
- Validation on a newer hospital dataset.
- A proper deployment setup with authentication and audit logging.

---

## 11. Viva quick answers

**Why split by patient ID?**
One patient can have several encounters. A normal row split could put the same
patient in both train and test, which leaks information and inflates scores.

**Why not use `encounter_id` or `patient_nbr`?**
They are identifiers, not clinical information. Using them would let the model
memorise rows instead of learning patterns.

**Why is accuracy not enough?**
Only ~11% of patients are readmitted. A model that always predicts “not
readmitted” would be about 89% accurate but catch zero readmissions. Recall,
precision and F1 matter more here.

**Why the cost-sensitive tree?**
Giving the positive class weight 3 makes the tree pay more attention to
readmissions, improving recall compared with the plain trees.

**Why soft voting?**
It averages predicted probabilities from compatible models, which is usually
more stable than a single tree.

---

*Built as a B.Tech 2nd-year machine learning project. All metrics and charts
come from the real dataset and the trained models — no fake results.*
