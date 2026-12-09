import { RotateCcw, ShieldAlert } from 'lucide-react'

// Colour used for each risk category.
const riskColor = {
  Low: '#22c55e',
  Medium: '#f59e0b',
  High: '#e11d48',
}

const badgeClass = {
  Low: 'badge-low',
  Medium: 'badge-medium',
  High: 'badge-high',
}

// Circular SVG gauge that fills up to the risk score (0-100).
function Gauge({ score, category }) {
  const radius = 82
  const stroke = 14
  const circumference = 2 * Math.PI * radius
  const filled = Math.max(0, Math.min(100, score))
  const offset = circumference * (1 - filled / 100)
  const color = riskColor[category] || '#1d64e8'

  return (
    <div className="gauge">
      <svg viewBox="0 0 200 200" width="100%" height="100%" role="img" aria-label={`Risk score ${score} out of 100`}>
        <circle
          cx="100"
          cy="100"
          r={radius}
          fill="none"
          stroke="#eef3fb"
          strokeWidth={stroke}
        />
        <circle
          cx="100"
          cy="100"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 100 100)"
          style={{ transition: 'stroke-dashoffset 0.9s ease' }}
        />
      </svg>
      <div className="gauge-center">
        <div className="gauge-score" style={{ color }}>
          {score.toFixed(1)}
        </div>
        <div className="gauge-label">Risk score / 100</div>
      </div>
    </div>
  )
}

export default function RiskResult({ result, onReset }) {
  if (!result) {
    return (
      <div className="result-placeholder">
        <div className="result-placeholder-icon">
          <ShieldAlert size={28} />
        </div>
        <h3>No prediction yet</h3>
        <p>
          Fill in the patient form and click “Predict readmission risk” to see
          the score, category and model explanation.
        </p>
        <div className="risk-legend" style={{ marginTop: 20, textAlign: 'left' }}>
          <div className="risk-legend-row">
            <span className="risk-dot low" />
            Low risk
            <b>0 – 29</b>
          </div>
          <div className="risk-legend-row">
            <span className="risk-dot medium" />
            Medium risk
            <b>30 – 59</b>
          </div>
          <div className="risk-legend-row">
            <span className="risk-dot high" />
            High risk
            <b>60 – 100</b>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fade-in">
      <Gauge score={result.risk_score} category={result.risk_category} />

      <div style={{ marginTop: 14 }}>
        <span className={`badge ${badgeClass[result.risk_category] || 'badge-blue'}`}>
          {result.risk_category} risk
        </span>
      </div>

      <div className="result-explanation">{result.explanation}</div>

      <div className="result-meta">
        <div className="meta-row">
          <span>Predicted probability</span>
          <span>{(result.probability * 100).toFixed(1)}%</span>
        </div>
        <div className="meta-row">
          <span>Selected model</span>
          <span>{result.model}</span>
        </div>
        <div className="meta-row">
          <span>Risk category</span>
          <span>{result.risk_category}</span>
        </div>
      </div>

      <div className="note-box" style={{ marginTop: 14 }}>
        {result.note}
      </div>

      {onReset ? (
        <button
          type="button"
          className="btn btn-light btn-block"
          style={{ marginTop: 14 }}
          onClick={onReset}
        >
          <RotateCcw size={15} />
          Predict another patient
        </button>
      ) : null}
    </div>
  )
}
