import { useCallback, useEffect, useState } from 'react'
import { Award, BarChart3, CheckCircle2 } from 'lucide-react'
import { getPerformance, getErrorMessage } from '../services/api'
import { ErrorState, Loading } from '../components/Feedback'

const recommendedModel = 'Cost-Sensitive Decision Tree'

const reasonMap = {
  'Naive Bayes': 'Simple baseline model. Fast, but it does not predict readmission risk accurately on this imbalanced dataset.',
  'Decision Tree (Entropy)': 'Easy to understand and gives balanced results, but it misses some high-risk patients compared to the recommended model.',
  'Cost-Sensitive Decision Tree': 'Recommended for this project because it gives extra importance to readmitted patients and gives better risk-focused predictions for triage.',
}

export default function ModelComparison() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await getPerformance()
      setData(response.data)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  if (loading) return <Loading label="Loading model comparison..." />
  if (error || !data) {
    return <ErrorState message={error || 'Could not load model comparison.'} onRetry={loadData} />
  }

  const models = data.models || []

  return (
    <div className="fade-in">
      <div className="page-header">
        <div>
          <div className="eyebrow">Model evaluation</div>
          <h1 className="page-title">Model Comparison</h1>
          <p className="page-subtitle">
            Comparison of the three classification models used in this project on the same test dataset.
          </p>
        </div>
        <span className="badge badge-blue">3 Models</span>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-head">
          <div>
            <div className="card-title">
              <BarChart3 size={17} />
              Model Performance Table
            </div>
            <div className="card-subtitle">
              The recommended model is highlighted.
            </div>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Model</th>
                <th>Accuracy</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>F1 Score</th>
                <th>ROC-AUC</th>
                <th>Specificity</th>
                <th>Recommendation</th>
              </tr>
            </thead>
            <tbody>
              {models.map((model) => {
                const isRecommended = model.model === recommendedModel
                return (
                  <tr
                    key={model.model}
                    className={isRecommended ? 'recommended-row' : ''}
                  >
                    <td style={{ fontWeight: 600 }}>
                      {model.model}
                      {isRecommended ? (
                        <span className="badge badge-green" style={{ marginLeft: 8 }}>
                          Recommended
                        </span>
                      ) : null}
                    </td>
                    <td>{Number(model.accuracy).toFixed(4)}</td>
                    <td>{Number(model.precision).toFixed(4)}</td>
                    <td>{Number(model.recall).toFixed(4)}</td>
                    <td>{Number(model.f1).toFixed(4)}</td>
                    <td>{Number(model.roc_auc).toFixed(4)}</td>
                    <td>{Number(model.specificity).toFixed(4)}</td>
                    <td>
                      {isRecommended ? (
                        <span style={{ color: '#047857', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          <CheckCircle2 size={15} />
                          Best for this project
                        </span>
                      ) : (
                        <span style={{ color: '#66768f' }}>Not recommended</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid-3">
        {models.map((model) => {
          const isRecommended = model.model === recommendedModel
          return (
            <div
              key={model.model}
              className={`card ${isRecommended ? 'recommended-card' : ''}`}
            >
              <div className="card-title" style={{ marginBottom: 10, justifyContent: 'space-between' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Award size={17} />
                  {model.model}
                </span>
                {isRecommended ? <span className="badge badge-green">Recommended</span> : null}
              </div>
              <p className="card-subtitle" style={{ marginTop: 0, fontSize: '0.8rem' }}>
                {reasonMap[model.model] || 'Classification model used in this project.'}
              </p>
              {isRecommended ? (
                <div className="note-box recommended-note" style={{ marginTop: 12 }}>
                  <strong>Why recommended:</strong> it handles class imbalance and focuses more on detecting patients who may be readmitted within 30 days.
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
