import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Stethoscope,
  BarChart3,
  Info,
  HeartPulse,
} from 'lucide-react'

// Every page in the app, with its icon and URL.
const links = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/prediction', label: 'Patient Prediction', icon: Stethoscope },
  { to: '/comparison', label: 'Model Comparison', icon: BarChart3 },
  { to: '/about', label: 'About Project', icon: Info },
]

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {/* Dark backdrop shown behind the menu on small screens. */}
      <button
        type="button"
        className={`sidebar-overlay ${open ? 'show' : ''}`}
        aria-label="Close menu"
        onClick={onClose}
      />

      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <HeartPulse size={23} />
          </div>
          <div>
            <div className="brand-name">ReadmitRisk</div>
            <div className="brand-sub">Healthcare ML</div>
          </div>
        </div>

        <div className="nav-section-label">Workspace</div>

        <nav>
          <ul className="nav-list">
            {links.map((link) => {
              const Icon = link.icon
              return (
                <li key={link.to}>
                  <NavLink
                    to={link.to}
                    end={link.end}
                    className={({ isActive }) =>
                      `nav-link ${isActive ? 'active' : ''}`
                    }
                    onClick={onClose}
                  >
                    <Icon className="nav-icon" />
                    <span>{link.label}</span>
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-copy">Academic demo · Not for clinical use</div>
        </div>
      </aside>
    </>
  )
}
