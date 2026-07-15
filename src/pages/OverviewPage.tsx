import {
  Activity,
  Droplets,
  Gauge,
  Mail,
  RefreshCw,
  Shield,
  Siren,
  SunMedium,
  Thermometer,
  UserCircle2,
  Zap,
} from 'lucide-react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AlertIcon, BrandMark, MetricCard } from '../components/ui'
import type { AlertItem, MeasurementPoint } from '../types'
import { formatHour, getEfficiencyLabel, getMetricStatus } from '../utils/format'

type OverviewPageProps = {
  latestMeasurement: MeasurementPoint
  realtimeSeries: MeasurementPoint[]
  alerts: AlertItem[]
  lastUpdated: Date
  fullName: string
  email: string
  selectedRole: 'utilisateur' | 'administrateur'
  emailAlertsEnabled: boolean
  smsAlertsEnabled: boolean
}

export function OverviewPage({
  latestMeasurement,
  realtimeSeries,
  alerts,
  lastUpdated,
  fullName,
  email,
  selectedRole,
  emailAlertsEnabled,
  smsAlertsEnabled,
}: OverviewPageProps) {
  const liveChartData = realtimeSeries.map((point) => ({
    time: formatHour(point.timestamp),
    production: point.power,
    irradiance: point.irradiance,
  }))

  const efficiencyLabel = getEfficiencyLabel(latestMeasurement.efficiency)
  const mailSummary = emailAlertsEnabled
    ? `Les alertes critiques sont envoyees a ${email || 'l adresse utilisateur enregistree'}.`
    : 'Les envois par mail sont actuellement desactives.'

  return (
    <>
      <section className="hero-header hero-header--illustrated">
        <div>
          <h2>Vue d&apos;ensemble du Systeme</h2>
          <p>
            Monitoring en temps reel de l&apos;installation solaire ENSPD avec
            rafraichissement automatique toutes les 5 secondes.
          </p>
        </div>
        <div className="hero-header__visual" aria-hidden="true">
          <div className="hero-panels">
            <div className="hero-panels__sun" />
            <div className="hero-panels__array">
              {Array.from({ length: 6 }).map((_, index) => (
                <span key={index} className="hero-panels__cell" />
              ))}
            </div>
            <div className="hero-panels__brand">
              <BrandMark />
            </div>
          </div>
        </div>
        <div className="refresh-badge">
          <RefreshCw size={14} />
          <span>Derniere mise a jour: {lastUpdated.toLocaleTimeString('fr-FR')}</span>
        </div>
      </section>

      <section className="metrics-grid">
        <MetricCard title="Tension (V)" value={latestMeasurement.voltage} status={getMetricStatus('Tension', latestMeasurement.voltage)} icon={Zap} />
        <MetricCard title="Courant (A)" value={latestMeasurement.current} status={getMetricStatus('Courant', latestMeasurement.current)} icon={Gauge} />
        <MetricCard title="Puissance (W)" value={latestMeasurement.power} status={getMetricStatus('Puissance', latestMeasurement.power)} icon={Activity} />
        <MetricCard title="Rendement (%)" value={latestMeasurement.efficiency} status={efficiencyLabel} icon={Shield} />
        <MetricCard title="Temperature (°C)" value={latestMeasurement.temperature} status={getMetricStatus('Temperature', latestMeasurement.temperature)} icon={Thermometer} />
        <MetricCard title="Ensoleillement (W/m²)" value={latestMeasurement.irradiance} status="Irradie" icon={SunMedium} />
        <MetricCard title="Humidite (%)" value={latestMeasurement.humidity} status={getMetricStatus('Humidite', latestMeasurement.humidity)} icon={Droplets} />
      </section>

      <section className="dashboard-grid">
        <article className="panel-card chart-card">
          <div className="panel-card__header">
            <div>
              <h3>Production et Ensoleillement</h3>
              <p>Suivi horaire de la chaine photovoltaique.</p>
            </div>
            <span className="info-chip">Fenetre courante: 24 h</span>
          </div>

          <ResponsiveContainer width="100%" height={360}>
            <LineChart data={liveChartData}>
              <CartesianGrid stroke="#d7dce7" strokeDasharray="3 3" />
              <XAxis dataKey="time" tickLine={false} axisLine={false} />
              <YAxis tickLine={false} axisLine={false} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="production" stroke="#16386b" strokeWidth={3} dot={false} name="Production (W)" />
              <Line type="monotone" dataKey="irradiance" stroke="#f2b705" strokeWidth={2} strokeDasharray="4 4" dot={false} name="Ensoleillement (W/m²)" />
            </LineChart>
          </ResponsiveContainer>
        </article>

        <article id="alertes-critiques" className="panel-card alerts-card">
          <div className="panel-card__header">
            <div>
              <h3>Alertes Recentes</h3>
              <p>Journal prioritaire de supervision.</p>
            </div>
            <Siren size={18} />
          </div>

          <div className="alert-list">
            {alerts.map((alert) => (
              <div key={alert.id} className={`alert-item alert-item--${alert.level}`}>
                <div className="alert-item__icon">
                  <AlertIcon level={alert.level} />
                </div>
                <div>
                  <div className="alert-item__topline">
                    <strong>{alert.title}</strong>
                    <span>{alert.time}</span>
                  </div>
                  <p>{alert.message}</p>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="spec-grid">
        <article id="rendement" className="panel-card spec-card">
          <div className="panel-card__header">
            <div>
              <h3>Rendement du Systeme</h3>
              <p>Lecture instantanee de l&apos;efficacite et du niveau de production.</p>
            </div>
            <Shield size={18} />
          </div>
          <ul className="plain-list plain-list--tight">
            <li>Rendement instantane: {latestMeasurement.efficiency.toFixed(1)} %</li>
            <li>Niveau de rendement: {efficiencyLabel}</li>
            <li>Production actuelle: {latestMeasurement.power.toFixed(1)} W</li>
            <li>Energie estimee du cycle: {latestMeasurement.producedEnergy.toFixed(1)} kWh</li>
          </ul>
        </article>

        <article id="utilisateur" className="panel-card spec-card">
          <div className="panel-card__header">
            <div>
              <h3>Utilisateur Connecte</h3>
              <p>Informations de session et droits en cours.</p>
            </div>
            <UserCircle2 size={18} />
          </div>
          <ul className="plain-list plain-list--tight">
            <li>Nom: {fullName}</li>
            <li>Role: {selectedRole === 'administrateur' ? 'Administrateur' : 'Utilisateur'}</li>
            <li>Email: {email}</li>
            <li>Alertes SMS: {smsAlertsEnabled ? 'Activees' : 'Desactivees'}</li>
          </ul>
        </article>

        <article id="message-mail" className="panel-card spec-card">
          <div className="panel-card__header">
            <div>
              <h3>Message par Mail</h3>
              <p>Canal de notification principal pour les alertes de supervision.</p>
            </div>
            <Mail size={18} />
          </div>
          <div className="mail-preview">
            <strong>Objet: Alerte supervision solaire ENSPD</strong>
            <p>{mailSummary}</p>
            <p>Derniere synthese: rendement {latestMeasurement.efficiency.toFixed(1)} %, puissance {latestMeasurement.power.toFixed(1)} W.</p>
          </div>
        </article>

        <article id="historique-alertes" className="panel-card spec-card spec-card--wide">
          <div className="panel-card__header">
            <div>
              <h3>Historique des Alertes</h3>
              <p>Journal chronologique des incidents et avertissements remontes par la plateforme.</p>
            </div>
            <Siren size={18} />
          </div>
          <div className="activity-list">
            {alerts.map((alert) => (
              <div key={`history-${alert.id}-${alert.time}`} className="activity-item">
                <AlertIcon level={alert.level} />
                <div>
                  <span>{alert.time}</span>
                  <strong>{alert.title}</strong>
                  <p>{alert.message}</p>
                </div>
              </div>
            ))}
            {alerts.length === 0 ? (
              <div className="empty-state">
                <strong>Aucune alerte recente</strong>
                <p>Le journal des alertes se remplira des la prochaine anomalie detectee.</p>
              </div>
            ) : null}
          </div>
        </article>
      </section>
    </>
  )
}
