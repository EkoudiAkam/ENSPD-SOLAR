import { CircleAlert, Radio } from 'lucide-react'
import { AlertIcon, SummaryCard } from '../components/ui'
import type { ApiAlert, ApiCapteurs } from '../api/enspd'

type SensorsPageProps = {
  sensors: ApiCapteurs | null
  alerts: ApiAlert[]
  loading: boolean
}

export function SensorsPage({ sensors, alerts, loading }: SensorsPageProps) {
  const total = sensors?.total ?? 0
  const enMarche = sensors?.en_marche ?? 0
  const defectueux = sensors?.defectueux ?? 0

  return (
    <>
      <section className="page-header">
        <div>
          <h2>Surveillance des Capteurs</h2>
          <p>Etat en temps reel des sondes d&apos;irradiance, thermiques et electriques.</p>
        </div>
        {loading ? <span>Chargement...</span> : null}
      </section>

      <section className="sensor-summary">
        <SummaryCard title="Total capteurs" value={total} icon={Radio} />
        <SummaryCard title="En marche" value={enMarche} icon={Radio} positive />
        <SummaryCard title="Defectueux" value={defectueux} icon={CircleAlert} danger />
      </section>

      <section className="sensors-layout">
        <article className="panel-card">
          <div className="panel-card__header">
            <div>
              <h3>Inventaire des Capteurs</h3>
              <p>Etat, lecture courante et dernier statut connu.</p>
            </div>
          </div>

          <div className="sensor-grid">
            {(sensors?.capteurs ?? []).map((sensor) => (
              <div
                key={sensor.id}
                className={`sensor-card ${sensor.etat === 'hors_ligne' ? 'sensor-card--offline' : sensor.etat === 'defectueux' ? 'sensor-card--fault' : ''}`}
              >
                <div className="sensor-card__header">
                  <strong>{sensor.nom}</strong>
                  <span
                    className={`sensor-badge ${sensor.etat === 'hors_ligne' ? 'sensor-badge--offline' : sensor.etat === 'defectueux' ? 'sensor-badge--fault' : ''}`}
                  >
                    {sensor.etat === 'marche' ? 'En ligne' : sensor.etat === 'hors_ligne' ? 'Hors ligne' : 'Defectueux'}
                  </span>
                </div>
                <span className="sensor-card__label">
                  {sensor.type} ({sensor.unite})
                </span>
                <div className="sensor-card__value">
                  {sensor.derniere_lecture ? new Date(sensor.derniere_lecture).toLocaleString('fr-FR') : '---'}
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="panel-card">
          <div className="panel-card__header">
            <div>
              <h3>Journal d&apos;activite</h3>
              <p>Evenements techniques et anomalies recentes.</p>
            </div>
          </div>
          <div className="activity-list">
            {alerts.map((item) => (
              <div key={`${item.type}-${item.date_alerte}`} className="activity-item">
                <AlertIcon level={item.niveau} />
                <div>
                  <span>{new Date(item.date_alerte).toLocaleString('fr-FR')}</span>
                  <strong>{item.type}</strong>
                  <p>{item.message}</p>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>
    </>
  )
}
