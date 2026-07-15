import type { ComponentType, SVGProps } from 'react'
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CircleAlert,
  Download,
  Gauge,
  History,
  LogOut,
  Mail,
  Menu,
  UserCircle2,
} from 'lucide-react'
import type { AlertLevel, Role, View } from '../types'

type IconType = ComponentType<SVGProps<SVGSVGElement>>

type TopBarProps = {
  navItems: ReadonlyArray<{ id: View; label: string }>
  activeView: View
  selectedRole: Role
  mobileMenuOpen: boolean
  setActiveView: (view: View) => void
  setMobileMenuOpen: (value: boolean) => void
  onLogout: () => void
}

export function TopBar({
  navItems,
  activeView,
  selectedRole,
  mobileMenuOpen,
  setActiveView,
  setMobileMenuOpen,
  onLogout,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="topbar__brand">
        <BrandMark />
        <div>
          <strong>ENSPD Panels Solar</strong>
          <span>Solar Monitoring Platform</span>
        </div>
      </div>

      <button
        type="button"
        className="menu-button"
        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        aria-label="Ouvrir le menu"
      >
        <Menu size={20} />
      </button>

      <nav className={`topbar__nav ${mobileMenuOpen ? 'is-open' : ''}`}>
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={activeView === item.id ? 'is-active' : ''}
            onClick={() => {
              setActiveView(item.id)
              setMobileMenuOpen(false)
            }}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="topbar__actions">
        <span className={`role-pill ${selectedRole === 'administrateur' ? 'admin' : ''}`}>
          {selectedRole === 'administrateur' ? 'Administrateur' : 'Utilisateur'}
        </span>
        <Bell size={18} />
        <UserCircle2 size={18} />
        <button type="button" className="icon-button" onClick={onLogout}>
          <LogOut size={18} />
        </button>
      </div>
    </header>
  )
}

export function Sidebar({ onExport }: { onExport: () => void }) {
  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <BrandMark />
        <div>
          <strong>ENSPD Monitoring</strong>
          <span>Technical Division</span>
        </div>
      </div>

      <ul className="sidebar__menu">
        <li>
          <a href="#alertes-critiques" style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'inherit', textDecoration: 'none', width: '100%' }}>
            <CircleAlert size={16} />
            <span>Alertes Critiques</span>
          </a>
        </li>
        <li>
          <a href="#rendement" style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'inherit', textDecoration: 'none', width: '100%' }}>
            <Gauge size={16} />
            <span>Rendement</span>
          </a>
        </li>
        <li>
          <a href="#historique-alertes" style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'inherit', textDecoration: 'none', width: '100%' }}>
            <History size={16} />
            <span>Historique des alertes</span>
          </a>
        </li>
        <li>
          <a href="#utilisateur" style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'inherit', textDecoration: 'none', width: '100%' }}>
            <UserCircle2 size={16} />
            <span>Utilisateur</span>
          </a>
        </li>
        <li>
          <a href="#message-mail" style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'inherit', textDecoration: 'none', width: '100%' }}>
            <Mail size={16} />
            <span>Message par mail</span>
          </a>
        </li>
      </ul>

      <button type="button" className="sidebar__export" onClick={onExport}>
        <Download size={16} />
        <span>Exporter Donnees</span>
      </button>
    </aside>
  )
}

export function BrandMark() {
  return (
    <div className="brand-mark">
      <span className="brand-mark__accent" />
      <span className="brand-mark__letter">P</span>
    </div>
  )
}

export function MetricCard({
  title,
  value,
  status,
  icon: Icon,
}: {
  title: string
  value: number
  status: string
  icon: IconType
}) {
  return (
    <article className="metric-card">
      <div className="metric-card__header">
        <span>{title}</span>
        <Icon />
      </div>
      <strong>{value}</strong>
      <span className="status-chip">{status}</span>
    </article>
  )
}

export function SummaryCard({
  title,
  value,
  icon: Icon,
  positive = false,
  danger = false,
}: {
  title: string
  value: number
  icon: IconType
  positive?: boolean
  danger?: boolean
}) {
  return (
    <article className={`summary-card ${positive ? 'positive' : ''} ${danger ? 'danger' : ''}`}>
      <div>
        <span>{title}</span>
        <strong>{value}</strong>
      </div>
      <div className="summary-card__icon">
        <Icon />
      </div>
    </article>
  )
}

export function ToggleRow({
  icon: Icon,
  title,
  description,
  checked,
  onToggle,
}: {
  icon: IconType
  title: string
  description: string
  checked: boolean
  onToggle: () => void
}) {
  return (
    <div className="toggle-row">
      <div className="toggle-row__copy">
        <Icon />
        <div>
          <strong>{title}</strong>
          <p>{description}</p>
        </div>
      </div>
      <button type="button" className={`toggle ${checked ? 'is-on' : ''}`} onClick={onToggle}>
        <span />
      </button>
    </div>
  )
}

export function RangeCard({
  title,
  value,
  min,
  max,
  current,
  onChange,
}: {
  title: string
  value: string
  min: number
  max: number
  current: number
  onChange: (value: number) => void
}) {
  return (
    <label className="range-card">
      <div className="range-card__header">
        <span>{title}</span>
        <strong>{value}</strong>
      </div>
      <input type="range" min={min} max={max} value={current} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  )
}

export function AlertIcon({ level }: { level: AlertLevel }) {
  if (level === 'error') return <CircleAlert className="icon-error" size={18} />
  if (level === 'warning') return <AlertTriangle className="icon-warning" size={18} />
  return <CheckCircle2 className="icon-info" size={18} />
}
