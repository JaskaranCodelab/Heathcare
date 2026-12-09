import axios from 'axios'

// All requests go to /api, which Vite forwards to FastAPI (see vite.config.js).
const api = axios.create({
  baseURL: '/api',
  timeout: 180000,
})

export const getDashboard = () => api.get('/dashboard')
export const getDataset = () => api.get('/dataset')
export const getModels = () => api.get('/models')
export const getPerformance = () => api.get('/performance')
export const getDemoPatient = (level) =>
  api.get('/demo-patient', { params: { level } })
export const predictRisk = (modelName, patient) =>
  api.post('/predict', { model_name: modelName, patient })

export function getErrorMessage(error) {
  return (
    error?.response?.data?.detail ||
    error?.message ||
    'Something went wrong. Please try again.'
  )
}
