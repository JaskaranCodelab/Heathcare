import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Activity,
  BrainCircuit,
  ChevronDown,
  ListChecks,
  Settings2,
  Sparkles,
  Stethoscope,
} from 'lucide-react'
import {
  getDataset,
  getDemoPatient,
  getErrorMessage,
  getModels,
  predictRisk,
} from '../services/api'
import RiskResult from '../components/RiskResult'
import { ErrorState, Loading } from '../components/Feedback'
import { demoPatients } from '../data/demoPatients'

// Sensible starting values for the dropdowns (only used if they exist).
const preferredValues = {
  race: 'Caucasian',
  gender: 'Female',
  age: '[60-70)',
  admission_type_id: '1',
  discharge_disposition_id: '1',
  admission_source_id: '7',
  max_glu_serum: 'Unknown',
  A1Cresult: 'Unknown',
  insulin: 'No',
  change: 'No',
  diabetesMed: 'Yes',
}

const selectLabels = {
  race: 'Race',
  gender: 'Gender',
  age: 'Age group',
  admission_type_id: 'Admission type',
  discharge_disposition_id: 'Discharge disposition',
  admission_source_id: 'Admission source',
  max_glu_serum: 'Max glucose serum',
  A1Cresult: 'HbA1c result',
  insulin: 'Insulin',
  change: 'Medication change',
  diabetesMed: 'On diabetes medication',
}

const numberLabels = {
  time_in_hospital: 'Time in hospital (days)',
  num_lab_procedures: 'Lab procedures',
  num_procedures: 'Procedures',
  num_medications: 'Medications',
  number_outpatient: 'Outpatient visits',
  number_emergency: 'Emergency visits',
  number_inpatient: 'Previous inpatient visits',
  number_diagnoses: 'Diagnoses',
}

// Convert the form state into the request body the API expects.
function buildPayload(formOptions, values) {
  const payload = {}
  Object.keys(formOptions.selects).forEach((column) => {
    payload[column] = values[column]
  })
  Object.keys(formOptions.numbers).forEach((column) => {
    payload[column] = Number(values[column])
  })
  return payload
}

function pickValue(optionList, preferred) {
  if (!optionList || optionList.length === 0) return ''
  const match = optionList.find((option) => option.value === preferred)
  return match ? match.value : optionList[0].value
}

function buildInitialPatient(options) {
  const patient = {}

  Object.keys(options.selects).forEach((column) => {
    patient[column] = pickValue(options.selects[column], preferredValues[column])
  })

  Object.keys(options.numbers).forEach((column) => {
    patient[column] = options.numbers[column].default
  })

  return patient
}

// One dropdown built from the real values in the dataset.
function SelectField({ name, label, choices, value, onChange }) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <select
        id={name}
        name={name}
        value={value ?? ''}
        onChange={(event) => onChange(name, event.target.value)}
        required
      >
        {choices.map((choice) => (
          <option key={choice.value} value={choice.value}>
            {choice.label}
          </option>
        ))}
      </select>
    </div>
  )
}

// One numeric input with the real minimum and maximum from the dataset.
function NumberField({ name, label, range, value, onChange }) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type="number"
        min={range.min}
        max={range.max}
        value={value ?? ''}
        onChange={(event) => onChange(name, event.target.value)}
        required
      />
      <span className="hint">
        Dataset range: {range.min}–{range.max}
      </span>
    </div>
  )
}

export default function Prediction() {
  const [options, setOptions] = useState(null)
  const [models, setModels] = useState([])
  const [trained, setTrained] = useState(true)
  const [modelName, setModelName] = useState('')
  const [patient, setPatient] = useState({})
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [predicting, setPredicting] = useState(false)
  const [error, setError] = useState('')
  const [predictError, setPredictError] = useState('')
  const [demoOpen, setDemoOpen] = useState(false)
  const [demoLoading, setDemoLoading] = useState('')
  // Stops a slow form load from overwriting values the user has already set
  // (including demo values).
  const formTouched = useRef(false)
  const demoRef = useRef(null)
  const lastDemoIndex = useRef({})

  const loadForm = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [datasetResponse, modelsResponse] = await Promise.all([
        getDataset(),
        getModels(),
      ])

      const formOptions = datasetResponse.data.options
      const modelList = modelsResponse.data.models

      setOptions(formOptions)
      setModels(modelList)
      setTrained(modelsResponse.data.trained)
      if (!formTouched.current) {
        setPatient(buildInitialPatient(formOptions))
      }

      // Prefer the cost-sensitive tree by default, like the triage page.
      const preferred =
        modelList.find((model) => model.name === 'Cost-Sensitive Decision Tree') ||
        modelList[0]
      setModelName(preferred ? preferred.name : '')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadForm()
  }, [loadForm])

  // Close the demo menu when clicking elsewhere or pressing Escape.
  useEffect(() => {
    if (!demoOpen) return undefined

    function handlePointerDown(event) {
      if (demoRef.current && !demoRef.current.contains(event.target)) {
        setDemoOpen(false)
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') setDemoOpen(false)
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [demoOpen])

  function updateField(name, value) {
    formTouched.current = true
    setPatient((previous) => ({ ...previous, [name]: value }))
    setPredictError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setDemoOpen(false)
    setPredictError('')

    if (!modelName) {
      setPredictError('Please select a model first.')
      return
    }

    // Convert numeric fields from strings to numbers before sending them.
    const payload = buildPayload(options, patient)

    setPredicting(true)
    try {
      const response = await predictRisk(modelName, payload)
      setResult(response.data)
    } catch (err) {
      setPredictError(getErrorMessage(err))
    } finally {
      setPredicting(false)
    }
  }

  // Pick a bundled real example when the API is unavailable (for example, an
  // older backend that has not been restarted with /api/demo-patient).
  function pickFallbackDemo(level) {
    const pool = demoPatients[level] || []
    if (pool.length === 0) return null

    let index = Math.floor(Math.random() * pool.length)
    if (pool.length > 1 && index === lastDemoIndex.current[level]) {
      index = (index + 1) % pool.length
    }
    lastDemoIndex.current[level] = index
    return pool[index]
  }

  // Ask the API for a random real patient from the chosen approximate risk
  // band, then fill the form. The prediction only runs when the user clicks Predict.
  async function loadDemo(level) {
    if (!options || demoLoading) return

    setDemoOpen(false)
    setPredictError('')
    setDemoLoading(level)

    try {
      let demo
      try {
        const response = await getDemoPatient(level)
        demo = response.data.patient
      } catch {
        demo = pickFallbackDemo(level)
      }

      if (!demo) {
        setPredictError('Could not load a demo patient. Please try again.')
        return
      }

      setResult(null)
      formTouched.current = true

      const demoPatient = {}
      Object.keys(options.selects).forEach((column) => {
        demoPatient[column] = demo[column] ?? patient[column]
      })
      Object.keys(options.numbers).forEach((column) => {
        demoPatient[column] = demo[column] ?? patient[column]
      })
      setPatient(demoPatient)
    } finally {
      setDemoLoading('')
    }
  }

  if (loading) return <Loading label="Loading patient form..." />
  if (error || !options) {
    return <ErrorState message={error || 'Could not load the patient form.'} onRetry={loadForm} />
  }

  const selectedModel = models.find((model) => model.name === modelName)

  return (
    <div className="fade-in">
      <div className="page-header" style={{ marginBottom: 18 }}>
        <div>
          <div className="eyebrow">Main feature</div>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <h1 className="page-title">Patient Prediction</h1>
            <div className="demo-picker" ref={demoRef}>
              <button
                type="button"
                className="btn btn-light btn-sm"
                onClick={() => setDemoOpen((open) => !open)}
                disabled={!options || predicting || Boolean(demoLoading)}
                title="Fill the form with a random low, medium or high risk patient"
                aria-haspopup="menu"
                aria-expanded={demoOpen}
              >
                {demoLoading ? <span className="spinner small" /> : <Sparkles size={15} />}
                {demoLoading ? 'Loading...' : 'Demo'}
                <ChevronDown
                  size={15}
                  className={`demo-chevron ${demoOpen ? 'open' : ''}`}
                />
              </button>

              {demoOpen ? (
                <div className="demo-menu" role="menu">
                  <div className="demo-menu-title">Fill form with a random</div>
                  <button
                    type="button"
                    className="demo-option"
                    role="menuitem"
                    onClick={() => loadDemo('Low')}
                  >
                    <span className="demo-dot low" />
                    <span>
                      <strong>Low risk</strong>
                      <small>Routine discharge care</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="demo-option"
                    role="menuitem"
                    onClick={() => loadDemo('Medium')}
                  >
                    <span className="demo-dot medium" />
                    <span>
                      <strong>Medium risk</strong>
                      <small>Follow-up may help</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="demo-option"
                    role="menuitem"
                    onClick={() => loadDemo('High')}
                  >
                    <span className="demo-dot high" />
                    <span>
                      <strong>High risk</strong>
                      <small>Prioritise follow-up</small>
                    </span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
          <p className="page-subtitle">
            Answer eight quick questions and the selected model will estimate
            the chance of readmission within 30 days. The remaining model
            features are pre-filled for you.
          </p>
        </div>
      </div>

      {!trained ? (
        <div className="note-box" style={{ marginBottom: 16 }}>
          Some models are not trained yet. Predictions may fail until the models
          have been trained.
        </div>
      ) : null}

      <div className="prediction-grid">
        <form className="card" onSubmit={handleSubmit}>
          <div className="card-head">
            <div>
              <div className="card-title">
                <Stethoscope size={17} />
                Patient information
              </div>
              <div className="card-subtitle">
                Only the eight most important features are shown. The other
                eleven are pre-filled with dataset defaults, so the model still
                receives all 19 inputs.
              </div>
            </div>
            <span className="badge badge-blue">8 quick fields</span>
          </div>

          <div className="form-section">
            <div className="form-section-title">
              <BrainCircuit size={15} />
              Model selection
            </div>
            <div className="form-grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
              <div className="field">
                <label htmlFor="model-name">Prediction model</label>
                <select
                  id="model-name"
                  value={modelName}
                  onChange={(event) => {
                    setModelName(event.target.value)
                    setPredictError('')
                    setResult(null)
                  }}
                  required
                >
                  {models.map((model) => (
                    <option key={model.name} value={model.name}>
                      {model.name}
                    </option>
                  ))}
                </select>
                <span className="hint">
                  {selectedModel
                    ? selectedModel.description
                    : 'Each model uses the same input features.'}
                </span>
              </div>
              <div className="info-box" style={{ fontSize: '0.72rem' }}>
                The <strong>Cost-Sensitive Decision Tree</strong> gives
                readmitted patients three times more weight, so it is used for
                the triage list.
              </div>
            </div>
          </div>

          <div className="form-section">
            <div className="form-section-title">
              <ListChecks size={15} />
              Key details — 8 quick questions
            </div>
            <div className="form-grid">
              <NumberField
                name="number_inpatient"
                label={numberLabels.number_inpatient}
                range={options.numbers.number_inpatient}
                value={patient.number_inpatient}
                onChange={updateField}
              />
              <SelectField
                name="discharge_disposition_id"
                label={selectLabels.discharge_disposition_id}
                choices={options.selects.discharge_disposition_id}
                value={patient.discharge_disposition_id}
                onChange={updateField}
              />
              <SelectField
                name="age"
                label={selectLabels.age}
                choices={options.selects.age}
                value={patient.age}
                onChange={updateField}
              />
              <NumberField
                name="time_in_hospital"
                label={numberLabels.time_in_hospital}
                range={options.numbers.time_in_hospital}
                value={patient.time_in_hospital}
                onChange={updateField}
              />
              <NumberField
                name="number_emergency"
                label={numberLabels.number_emergency}
                range={options.numbers.number_emergency}
                value={patient.number_emergency}
                onChange={updateField}
              />
              <NumberField
                name="num_lab_procedures"
                label={numberLabels.num_lab_procedures}
                range={options.numbers.num_lab_procedures}
                value={patient.num_lab_procedures}
                onChange={updateField}
              />
              <NumberField
                name="num_medications"
                label={numberLabels.num_medications}
                range={options.numbers.num_medications}
                value={patient.num_medications}
                onChange={updateField}
              />
              <NumberField
                name="number_diagnoses"
                label={numberLabels.number_diagnoses}
                range={options.numbers.number_diagnoses}
                value={patient.number_diagnoses}
                onChange={updateField}
              />
            </div>
            <div className="info-box" style={{ marginTop: 12, fontSize: '0.72rem' }}>
              These are the eight highest-importance features of the
              cost-sensitive tree. Previous inpatient visits and discharge
              destination alone account for about 68% of its decisions.
            </div>
          </div>

          <details className="advanced-box">
            <summary>
              <span className="advanced-summary-title">
                <Settings2 size={15} />
                Advanced details (optional)
              </span>
              <span className="advanced-summary-right">
                <span className="badge badge-gray">11 pre-filled</span>
                <ChevronDown size={16} className="advanced-chevron" />
              </span>
            </summary>

            <p className="hint" style={{ marginTop: 10 }}>
              These values are already filled with the dataset median or the
              most common category. Change them only if you know the patient&apos;s
              details.
            </p>

            <div className="form-section">
              <div className="form-section-title">Patient &amp; admission</div>
              <div className="form-grid">
                <SelectField
                  name="race"
                  label={selectLabels.race}
                  choices={options.selects.race}
                  value={patient.race}
                  onChange={updateField}
                />
                <SelectField
                  name="gender"
                  label={selectLabels.gender}
                  choices={options.selects.gender}
                  value={patient.gender}
                  onChange={updateField}
                />
                <SelectField
                  name="admission_type_id"
                  label={selectLabels.admission_type_id}
                  choices={options.selects.admission_type_id}
                  value={patient.admission_type_id}
                  onChange={updateField}
                />
                <SelectField
                  name="admission_source_id"
                  label={selectLabels.admission_source_id}
                  choices={options.selects.admission_source_id}
                  value={patient.admission_source_id}
                  onChange={updateField}
                />
              </div>
            </div>

            <div className="form-section">
              <div className="form-section-title">Other clinical details</div>
              <div className="form-grid">
                <NumberField
                  name="num_procedures"
                  label={numberLabels.num_procedures}
                  range={options.numbers.num_procedures}
                  value={patient.num_procedures}
                  onChange={updateField}
                />
                <NumberField
                  name="number_outpatient"
                  label={numberLabels.number_outpatient}
                  range={options.numbers.number_outpatient}
                  value={patient.number_outpatient}
                  onChange={updateField}
                />
                <SelectField
                  name="max_glu_serum"
                  label={selectLabels.max_glu_serum}
                  choices={options.selects.max_glu_serum}
                  value={patient.max_glu_serum}
                  onChange={updateField}
                />
                <SelectField
                  name="A1Cresult"
                  label={selectLabels.A1Cresult}
                  choices={options.selects.A1Cresult}
                  value={patient.A1Cresult}
                  onChange={updateField}
                />
                <SelectField
                  name="insulin"
                  label={selectLabels.insulin}
                  choices={options.selects.insulin}
                  value={patient.insulin}
                  onChange={updateField}
                />
                <SelectField
                  name="change"
                  label={selectLabels.change}
                  choices={options.selects.change}
                  value={patient.change}
                  onChange={updateField}
                />
                <SelectField
                  name="diabetesMed"
                  label={selectLabels.diabetesMed}
                  choices={options.selects.diabetesMed}
                  value={patient.diabetesMed}
                  onChange={updateField}
                />
              </div>
            </div>
          </details>

          {predictError ? (
            <div className="note-box" style={{ marginTop: 18, borderColor: '#ffd9dd', background: '#fff1f2', color: '#9f1239' }}>
              {predictError}
            </div>
          ) : null}

          <button
            type="submit"
            className="btn btn-primary btn-lg btn-block"
            style={{ marginTop: 22, letterSpacing: '0.06em' }}
            disabled={predicting}
          >
            {predicting ? (
              <span className="loading-inline">
                <span className="spinner small" />
                Predicting...
              </span>
            ) : (
              <>
                <Activity size={18} />
                PREDICT READMISSION RISK
              </>
            )}
          </button>
        </form>

        <aside className="result-sticky">
          <div className="card result-card">
            <div className="card-title" style={{ justifyContent: 'center', marginBottom: 2 }}>
              <Activity size={17} />
              Prediction result
            </div>
            <RiskResult result={result} onReset={() => setResult(null)} />
          </div>

          <div className="card">
            <div className="card-title" style={{ fontSize: '0.88rem' }}>
              Reading the result
            </div>
            <p className="card-subtitle" style={{ marginTop: 8 }}>
              The score is the model&apos;s estimated probability of readmission,
              shown out of 100. It is a teaching demo, not a medical decision.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
