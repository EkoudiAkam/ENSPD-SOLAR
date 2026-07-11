import {
  Activity,
  Database,
  Droplets,
  Gauge,
  RefreshCw,
  Settings,
  Shield,
  Siren,
  SunMedium,
  Thermometer,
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
import {
  databaseTables,
  featureBlocks,
  testCases,
  umlBlocks,
} from '../data/mockData'
import { AlertIcon, MetricCard } from '../components/ui'
import type { AlertItem, MeasurementPoint } from '../types'
import { formatHour, getMetricStatus } from '../utils/format'

type OverviewPageProps = {
  latestMeasurement: MeasurementPoint
  realtimeSeries: MeasurementPoint[]
  alerts: AlertItem[]
  lastUpdated: Date
}

export function OverviewPage({
  latestMeasurement,
  realtimeSeries,
  alerts,
  lastUpdated,
}: OverviewPageProps) {
  const liveChartData = realtimeSeries.map((point) => ({
    time: formatHour(point.timestamp),
    production: point.power,
    irradiance: point.irradiance,
  }))

  return (
    <>
      <section className="hero-header">
        <div>
          <h2>Vue d&apos;ensemble du Systeme</h2>
          <p>
            Monitoring en temps reel de l&apos;installation solaire ENSPD avec
            rafraichissement automatique toutes les 5 secondes.
          </p>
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
            <div className="period-switch compact">
              <button type="button">1H</button>
              <button type="button" className="is-active">24H</button>
              <button type="button">7J</button>
            </div>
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

        <article className="panel-card alerts-card">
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
        <article className="panel-card spec-card spec-card--wide">
          <div className="panel-card__header">
            <div>
              <h3>Cahier des Charges Integre</h3>
              <p>Synthese des exigences fonctionnelles, non fonctionnelles et de la modelisation UML.</p>
            </div>
            <Shield size={18} />
          </div>
          <div className="spec-columns">
            {featureBlocks.map((block) => (
              <div key={block.title} className="spec-block">
                <h4>{block.title}</h4>
                <ul>
                  {block.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </article>

        <article className="panel-card spec-card">
          <div className="panel-card__header">
            <div>
              <h3>Modelisation UML</h3>
              <p>Les trois diagrammes retenus pour la conception.</p>
            </div>
            <Settings size={18} />
          </div>
          <ul className="plain-list">
            {umlBlocks.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>

        <article className="panel-card spec-card">
          <div className="panel-card__header">
            <div>
              <h3>Base de Donnees</h3>
              <p>Structure cible derivee du diagramme de classes.</p>
            </div>
            <Database size={18} />
          </div>
          <ul className="plain-list">
            {databaseTables.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>

        <article className="panel-card spec-card spec-card--wide">
          <div className="panel-card__header">
            <div>
              <h3>Strategie de Tests</h3>
              <p>Simulation sans materiel, verification fonctionnelle et couverture des cas metier prioritaires.</p>
            </div>
            <Settings size={18} />
          </div>
          <div className="test-grid">
            {testCases.map((test) => (
              <span key={test} className="test-chip">
                {test}
              </span>
            ))}
          </div>
        </article>
      </section>
    </>
  )
}
