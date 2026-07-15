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
  const inactifs = sensors?.defectueux ?? 0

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
        <SummaryCard title="Actifs" value={enMarche} icon={Radio} positive />
        <SummaryCard title="Inactifs" value={inactifs} icon={CircleAlert} danger />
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
                    {sensor.etat === 'marche' ? 'Actif' : 'Inactif'}
                  </span>
                </div>
                <span className="sensor-card__label">
                  {sensor.type} ({sensor.unite})
                </span>
                <div className="sensor-card__value">
                  {sensor.etat === 'marche'
                    ? sensor.derniere_lecture
                      ? new Date(sensor.derniere_lecture).toLocaleString('fr-FR')
                      : '---'
                    : 'Inactif'}
                </div>
                <p className="sensor-card__detail">
                  {sensor.etat === 'marche'
                    ? 'Derniere lecture recue correctement.'
                    : 'Capteur a verifier: aucun relevé exploitable actuellement.'}
                </p>
              </div>
            ))}
            {!loading && (sensors?.capteurs ?? []).length === 0 ? (
              <div className="empty-state">
                <strong>Aucun capteur disponible</strong>
                <p>Les capteurs apparaitront ici des que le backend renverra leur inventaire.</p>
              </div>
            ) : null}
          </div>
        </article>

        <article className="panel-card">
          <div className="panel-card__header">
            <div>
              <h3>Capteurs a Controler</h3>
              <p>Liste des capteurs actuellement inactifs ou defectueux.</p>
            </div>
          </div>
          <div className="activity-list">
            {(sensors?.a_controler ?? []).map((item) => (
              <div key={`${item.nom}-${item.etat}`} className="activity-item">
                <AlertIcon level="error" />
                <div>
                  <span>Etat detecte: {item.etat}</span>
                  <strong>{item.nom}</strong>
                  <p>Le capteur est signale comme inactif et doit etre controle sur le terrain.</p>
                </div>
              </div>
            ))}
            {(sensors?.a_controler ?? []).length === 0
              ? alerts.map((item) => (
                  <div key={`${item.type}-${item.date_alerte}`} className="activity-item">
                    <AlertIcon level={item.niveau} />
                    <div>
                      <span>{new Date(item.date_alerte).toLocaleString('fr-FR')}</span>
                      <strong>{item.type}</strong>
                      <p>{item.message}</p>
                    </div>
                  </div>
                ))
              : null}
            {!loading && (sensors?.a_controler ?? []).length === 0 && alerts.length === 0 ? (
              <div className="empty-state">
                <strong>Aucun capteur inactif</strong>
                <p>Tous les capteurs remontes par le backend sont actuellement operationnels.</p>
              </div>
            ) : null}
          </div>
        </article>
      </section>
    </>
  )
}
