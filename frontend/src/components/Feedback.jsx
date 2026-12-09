import { AlertTriangle, Frown, Inbox, RefreshCw } from 'lucide-react'

// Shared loading, error and empty states so every page looks consistent.

export function Loading({ label = 'Loading data...' }) {
  return (
    <div className="state-card">
      <div className="spinner" />
      <p style={{ marginTop: 10 }}>{label}</p>
    </div>
  )
}

export function ErrorState({ message, onRetry, title = 'Could not load data' }) {
  return (
    <div className="state-card">
      <div className="state-icon" style={{ background: '#fff1f2', color: '#be123c' }}>
        <AlertTriangle size={24} />
      </div>
      <h3>{title}</h3>
      <p>{message}</p>
      {onRetry ? (
        <button type="button" className="btn btn-light btn-sm" onClick={onRetry}>
          <RefreshCw size={14} />
          Try again
        </button>
      ) : null}
    </div>
  )
}

export function EmptyState({ title, message, action }) {
  return (
    <div className="state-card">
      <div className="state-icon">
        <Inbox size={24} />
      </div>
      <h3>{title}</h3>
      <p>{message}</p>
      {action}
    </div>
  )
}

export function NotTrained({ message, action }) {
  return (
    <div className="state-card">
      <div className="state-icon" style={{ background: '#fff7e8', color: '#b45309' }}>
        <Frown size={24} />
      </div>
      <h3>Models are not trained yet</h3>
      <p>{message}</p>
      {action}
    </div>
  )
}
