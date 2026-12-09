import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  HeartPulse,
  Layers,
  ListChecks,
  Rocket,
  ShieldAlert,
  Target,
} from 'lucide-react'

const algorithms = [
  {
    name: 'Gaussian Naive Bayes',
    text: 'A fast probability model that assumes features are independent. It is a simple baseline for comparison.',
  },
  {
    name: 'Decision Tree (Entropy)',
    text: 'A decision tree that splits data using information gain (entropy). Easy to read and explain, with depth limited for stability.',
  },
  {
    name: 'Cost-Sensitive Decision Tree',
    text: 'A decision tree that gives readmitted patients three times more weight, so it catches more positive cases in this imbalanced dataset.',
  },
]

const technologies = [
  { group: 'Frontend', items: ['React', 'Vite', 'JavaScript', 'CSS', 'Axios', 'Recharts', 'Lucide React'] },
  { group: 'Backend', items: ['Python', 'FastAPI', 'Uvicorn', 'Pydantic'] },
  { group: 'Machine Learning', items: ['Pandas', 'NumPy', 'Scikit-learn', 'Matplotlib', 'Seaborn', 'Joblib'] },
]

const limitations = [
  'The dataset is from 1999–2008, so patterns may not match modern hospitals.',
  'Readmission is rare (about 11%), which makes high recall and high precision hard to reach together.',
  'The models use simple one-hot encoding and basic filling — no advanced feature engineering.',
  'Risk thresholds (0–29 / 30–59 / 60–100) are illustrative academic cutoffs, not medical guidelines.',
  'The prediction is a statistical estimate and is not a diagnosis or treatment recommendation.',
]

const futureScope = [
  'Add probability calibration so predicted percentages are more trustworthy.',
  'Engineer simple features such as previous inpatient visits per year or diagnosis groups.',
  'Try class weights and threshold tuning for a better recall–precision balance.',
  'Add SHAP or simple feature-importance explanations for each prediction.',
  'Validate on a newer hospital dataset before any real-world use.',
]

export default function About() {
  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <div className="eyebrow">Project documentation</div>
          <h1 className="page-title">About Project</h1>
          <p className="page-subtitle">
            A B.Tech machine learning project that predicts 30-day hospital
            readmission risk for diabetes patients and shows how model results
            can support follow-up care planning.
          </p>
        </div>
        <span className="badge badge-blue">Academic project</span>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-title" style={{ marginBottom: 10 }}>
            <HeartPulse size={17} />
            Introduction
          </div>
          <p className="card-subtitle" style={{ marginTop: 0, fontSize: '0.82rem' }}>
            Hospitals face penalties when patients are readmitted soon after
            discharge. If high-risk patients can be identified before they
            leave, the care team can arrange follow-up calls, earlier
            appointments or extra support.
          </p>
          <p className="card-subtitle" style={{ marginTop: 10, fontSize: '0.82rem' }}>
            This project uses the public UCI Diabetes 130-US Hospitals dataset
            to train three simple classification models and presents their
            results through a React dashboard and a FastAPI backend.
          </p>
        </div>

        <div className="card">
          <div className="card-title" style={{ marginBottom: 10 }}>
            <Target size={17} />
            Problem statement
          </div>
          <p className="card-subtitle" style={{ marginTop: 0, fontSize: '0.82rem' }}>
            Given information recorded during a hospital encounter, estimate
            the probability that the patient will be readmitted within 30 days.
            The target is built from the <code>readmitted</code> column:
            &lt;30 becomes 1, while &gt;30 and NO become 0.
          </p>
          <p className="card-subtitle" style={{ marginTop: 10, fontSize: '0.82rem' }}>
            The main challenge is class imbalance: only about 11% of cleaned
            encounters are positive, so a model can look accurate while missing
            most readmissions.
          </p>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">
              <ListChecks size={17} />
              Objectives
            </div>
            <div className="card-subtitle">
              What the project sets out to demonstrate.
            </div>
          </div>
        </div>
        <ul className="about-list" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
          <li>
            <CheckCircle2 size={15} />
            <span>Clean a real hospital dataset and build a clear 0/1 target.</span>
          </li>
          <li>
            <CheckCircle2 size={15} />
            <span>Split by patient ID so the same patient is not in train and test.</span>
          </li>
          <li>
            <CheckCircle2 size={15} />
            <span>Train three understandable classification models.</span>
          </li>
          <li>
            <CheckCircle2 size={15} />
            <span>Compare accuracy, precision, recall, F1, ROC-AUC and specificity.</span>
          </li>
          <li>
            <CheckCircle2 size={15} />
            <span>Present everything in a clean, responsive web interface.</span>
          </li>
        </ul>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">
              <BrainCircuit size={17} />
              Algorithms used
            </div>
            <div className="card-subtitle">
              Exactly three models, all trained on the same feature matrix.
            </div>
          </div>
        </div>
        <div className="grid-3">
          {algorithms.map((algorithm, index) => (
            <div key={algorithm.name} className="algo-card">
              <div className="algo-num">{index + 1}</div>
              <h4>{algorithm.name}</h4>
              <p>{algorithm.text}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">
              <Layers size={17} />
              Technologies
            </div>
            <div className="card-subtitle">
              Chosen to keep the project simple and easy to run in VS Code.
            </div>
          </div>
        </div>
        <div className="stack" style={{ gap: 14 }}>
          {technologies.map((group) => (
            <div key={group.group}>
              <div className="stat-label" style={{ marginBottom: 8 }}>
                {group.group}
              </div>
              <div className="chip-row">
                {group.items.map((item) => (
                  <span key={item} className="tech-chip">
                    {item}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid-2" style={{ marginTop: 16 }}>
        <div className="card">
          <div className="card-title" style={{ marginBottom: 12 }}>
            <AlertTriangle size={17} />
            Limitations
          </div>
          <ul className="about-list">
            {limitations.map((item) => (
              <li key={item}>
                <AlertTriangle size={14} style={{ color: '#b45309' }} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card">
          <div className="card-title" style={{ marginBottom: 12 }}>
            <Rocket size={17} />
            Future scope
          </div>
          <ul className="about-list">
            {futureScope.map((item) => (
              <li key={item}>
                <CheckCircle2 size={14} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="note-box" style={{ marginTop: 16 }}>
        <ShieldAlert size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
        <strong>Disclaimer:</strong> this is an academic machine learning demo
        built with a public dataset. It is not a medical device, has not been
        clinically validated, and must not be used to make decisions about real
        patients.
      </div>
    </div>
  )
}
