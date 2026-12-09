import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import Navbar from './components/Navbar'
import Dashboard from './pages/Dashboard'
import Prediction from './pages/Prediction'
import ModelComparison from './pages/ModelComparison'
import About from './pages/About'

// Title and subtitle shown in the top bar for each page.
const pageInfo = {
  '/': {
    title: 'Dashboard',
    subtitle: 'Dataset overview and model snapshot',
  },
  '/prediction': {
    title: 'Patient Prediction',
    subtitle: 'Estimate 30-day readmission risk for one patient',
  },
  '/comparison': {
    title: 'Model Comparison',
    subtitle: 'Compare all three models and see the recommended one',
  },
  '/about': {
    title: 'About Project',
    subtitle: 'Problem statement, methods and limitations',
  },
}

export default function App() {
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  // Close the mobile menu and scroll to the top whenever the page changes.
  useEffect(() => {
    setMenuOpen(false)
    window.scrollTo(0, 0)
  }, [location.pathname])

  const current = pageInfo[location.pathname] || pageInfo['/']

  return (
    <div className="app-shell">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className="main">
        <Navbar
          title={current.title}
          subtitle={current.subtitle}
          onMenuClick={() => setMenuOpen(true)}
        />

        <main className="page-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/prediction" element={<Prediction />} />
            <Route path="/comparison" element={<ModelComparison />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}
