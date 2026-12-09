import { Menu } from 'lucide-react'

export default function Navbar({ title, subtitle, onMenuClick }) {
  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  return (
    <header className="navbar">
      <button
        type="button"
        className="menu-button"
        onClick={onMenuClick}
        aria-label="Open menu"
      >
        <Menu size={19} />
      </button>

      <div>
        <div className="navbar-title">{title}</div>
        <div className="navbar-subtitle">{subtitle}</div>
      </div>

      <div className="navbar-right">
        <span className="navbar-date">{today}</span>
      </div>
    </header>
  )
}
