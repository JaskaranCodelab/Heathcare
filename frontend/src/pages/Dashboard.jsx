import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Database,
  HeartPulse,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { getDashboard } from '../services/api'
import StatCard from '../components/StatCard'
import { ErrorState, Loading } from '../components/Feedback'

const tooltipStyle = {
  borderRadius: 12,
  border: '1px solid #e3ebf7',
  boxShadow: '0 14px 30px -18px rgba(15, 42, 76, 0.35)',
  fontSize: 12,
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('en-IN')
}

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await getDashboard()
      setData(response.data)
    } catch (err) {
      setError(err?.response?.data?.detail || err?.message || 'Failed to load dashboard.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  if (loading) return <Loading label="Loading dashboard..." />
  if (error || !data) {
    return <ErrorState message={error || 'No dashboard data returned.'} onRetry={loadDashboard} />
  }

  const dataset = data.dataset

  return (
    <div className="fade-in">
      <section className="hero">
        <div>
          <span className="hero-badge">
            <Activity size={13} />
            Healthcare Analytics · ML Project
          </span>
          <h1>Healthcare Readmission Risk Stratification</h1>
          <p className="hero-text">
            A simple machine learning system that estimates whether a diabetes
            patient will be readmitted within 30 days, using three explainable
            models trained on the UCI Diabetes 130-US Hospitals dataset.
          </p>
          <div className="hero-actions">
            <Link to="/prediction" className="btn btn-primary">
              Predict a patient
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>

      </section>

      <div className="stats-grid">
        <StatCard
          icon={Database}
          label="Patient records"
          value={formatNumber(dataset.total_records)}
          hint={`${formatNumber(dataset.total_patients)} unique patients in the raw file`}
          tone="blue"
        />
        <StatCard
          icon={ShieldCheck}
          label="Cleaned for modelling"
          value={formatNumber(dataset.cleaned_records)}
          hint="Invalid targets and hospice/death discharges removed"
          tone="navy"
        />
        <StatCard
          icon={HeartPulse}
          label="Readmitted <30 days"
          value={formatNumber(dataset.readmitted)}
          hint={`${dataset.readmission_rate}% of cleaned records`}
          tone="rose"
        />
        <StatCard
          icon={UserCheck}
          label="Not readmitted"
          value={formatNumber(dataset.not_readmitted)}
          hint="Remainder of the cleaned records"
          tone="green"
        />
      </div>

      <div className="chart-grid">
        <div className="card">
          <div className="card-head" style={{ marginBottom: 4 }}>
            <div>
              <div className="card-title">
                <HeartPulse size={17} />
                Readmission distribution
              </div>
              <div className="card-subtitle">
                Target used by the models: 1 = readmitted within 30 days.
              </div>
            </div>
            <span className="badge badge-blue">Cleaned data</span>
          </div>

          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.target_chart} margin={{ top: 14, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 6" stroke="#eaf1fb" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#66768f' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#8a99b0' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) => `${Math.round(value / 1000)}k`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [formatNumber(value), 'Patients']}
                  cursor={{ fill: 'rgba(47, 124, 246, 0.06)' }}
                />
                <Bar dataKey="value" radius={[8, 8, 0, 0]} barSize={74}>
                  {data.target_chart.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={entry.name === 'Not readmitted' ? '#1d64e8' : '#f59e0b'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="chart-legend">
            <span>
              <span className="legend-dot" style={{ background: '#1d64e8' }} />
              Not readmitted
            </span>
            <span>
              <span className="legend-dot" style={{ background: '#f59e0b' }} />
              Readmitted in under 30 days
            </span>
          </div>
        </div>

        <div className="card">
          <div className="card-head" style={{ marginBottom: 4 }}>
            <div>
              <div className="card-title">
                <Users size={17} />
                Age distribution
              </div>
              <div className="card-subtitle">
                Number of encounters in each age band.
              </div>
            </div>
          </div>

          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.age_chart} margin={{ top: 14, right: 6, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 6" stroke="#eaf1fb" vertical={false} />
                <XAxis
                  dataKey="age"
                  tick={{ fontSize: 10, fill: '#66768f' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#8a99b0' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) => `${Math.round(value / 1000)}k`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [formatNumber(value), 'Patients']}
                  labelFormatter={(label) => `Age ${label}`}
                  cursor={{ fill: 'rgba(47, 124, 246, 0.06)' }}
                />
                <Bar dataKey="count" fill="#5ba3ff" radius={[7, 7, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="chart-legend">
            <span>Most encounters are in the 60–80 age range.</span>
          </div>
        </div>
      </div>

    </div>
  )
}
