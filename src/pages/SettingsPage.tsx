import { Bell, Database, Leaf, UserCircle2, WifiOff } from 'lucide-react'
import { RangeCard, ToggleRow } from '../components/ui'
import type { ApiSimulationConfig } from '../api/enspd'
import type { Role } from '../types'

type SettingsPageProps = {
  selectedRole: Role
  fullName: string
  email: string
  newPassword: string
  language: string
  emailAlertsEnabled: boolean
  smsAlertsEnabled: boolean
  simConfig: ApiSimulationConfig | null
  simDraft: {
    meteo: string
    facteurNuage: number
    intervalleSecondes: number
    chargeInitialePct: number
    autoSeed: boolean
  }
  loadingSim: boolean
  setFullName: (value: string) => void
  setEmail: (value: string) => void
  setNewPassword: (value: string) => void
  setLanguage: (value: string) => void
  setEmailAlertsEnabled: (value: boolean) => void
  setSmsAlertsEnabled: (value: boolean) => void
  setSimDraft: (draft: SettingsPageProps['simDraft']) => void
  profileMessage: string
  onSaveProfile: () => void
  onSaveSim: () => void
}

export function SettingsPage({
  selectedRole,
  fullName,
  email,
  newPassword,
  language,
  emailAlertsEnabled,
  smsAlertsEnabled,
  simConfig,
  simDraft,
  loadingSim,
  setFullName,
  setEmail,
  setNewPassword,
  setLanguage,
  setEmailAlertsEnabled,
  setSmsAlertsEnabled,
  setSimDraft,
  profileMessage,
  onSaveProfile,
  onSaveSim,
}: SettingsPageProps) {
  return (
    <>
      <section className="page-header">
        <div>
          <h2>Parametres du Systeme</h2>
          <p>Gere le profil, les notifications, les seuils d&apos;alerte et la preparation a la persistance des donnees.</p>
        </div>
      </section>

      <section className="settings-layout">
        <article className="panel-card">
          <div className="panel-card__header">
            <div>
              <h3>Profil Utilisateur</h3>
              <p>Preferences personnelles et acces securise.</p>
            </div>
            <UserCircle2 size={18} />
          </div>
          <div className="form-grid">
            <label>
              <span>Nom complet</span>
              <input value={fullName} onChange={(event) => setFullName(event.target.value)} />
            </label>
            <label>
              <span>Email</span>
              <input value={email} onChange={(event) => setEmail(event.target.value)} />
            </label>
            <label>
              <span>Nouveau mot de passe</span>
              <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
            </label>
            <label>
              <span>Langue</span>
              <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                <option>Francais</option>
                <option>English</option>
              </select>
            </label>
          </div>
          <button
            type="button"
            className="primary-button primary-button--small"
            onClick={onSaveProfile}
          >
            Enregistrer le profil
          </button>
          {profileMessage ? <p style={{ marginTop: 10, color: '#61718c' }}>{profileMessage}</p> : null}
        </article>

        <article className="panel-card">
          <div className="panel-card__header">
            <div>
              <h3>Notifications</h3>
              <p>Canaux d&apos;alerte en fonction de la criticite.</p>
            </div>
            <Bell size={18} />
          </div>
          <div className="toggle-list">
            <ToggleRow
              icon={Bell}
              title="Alertes par Email"
              description="Recevoir les rapports quotidiens et les alertes critiques."
              checked={emailAlertsEnabled}
              onToggle={() => setEmailAlertsEnabled(!emailAlertsEnabled)}
            />
            <ToggleRow
              icon={Bell}
              title="Alertes SMS"
              description="Recevoir les incidents majeurs d&apos;onduleur uniquement."
              checked={smsAlertsEnabled}
              onToggle={() => setSmsAlertsEnabled(!smsAlertsEnabled)}
            />
          </div>
        </article>

        <article className="panel-card panel-card--admin">
          <div className="panel-card__header">
            <div>
              <h3>Configuration Systeme</h3>
              <p>Configuration du mode simulation (meteo, intervalle, batterie) et operations base de donnees.</p>
            </div>
            <span className="role-pill admin">Admin seulement</span>
          </div>

          {selectedRole === 'administrateur' ? (
            <>
              <div className="slider-grid">
                <RangeCard
                  title="Facteur nuage"
                  value={`${simDraft.facteurNuage.toFixed(2)}`}
                  min={20}
                  max={115}
                  current={Math.round(simDraft.facteurNuage * 100)}
                  onChange={(value) =>
                    setSimDraft({ ...simDraft, facteurNuage: value / 100 })
                  }
                />
                <RangeCard
                  title="Intervalle (secondes)"
                  value={`${simDraft.intervalleSecondes}s`}
                  min={60}
                  max={3600}
                  current={simDraft.intervalleSecondes}
                  onChange={(value) =>
                    setSimDraft({ ...simDraft, intervalleSecondes: value })
                  }
                />
                <RangeCard
                  title="Charge batterie initiale"
                  value={`${simDraft.chargeInitialePct.toFixed(0)} %`}
                  min={10}
                  max={98}
                  current={Math.round(simDraft.chargeInitialePct)}
                  onChange={(value) =>
                    setSimDraft({ ...simDraft, chargeInitialePct: value })
                  }
                />
              </div>

              <div className="form-grid" style={{ marginTop: 18 }}>
                <label>
                  <span>Meteo</span>
                  <select
                    value={simDraft.meteo}
                    onChange={(event) =>
                      setSimDraft({ ...simDraft, meteo: event.target.value })
                    }
                    disabled={loadingSim}
                  >
                    <option value="ensoleille">Ensoleille</option>
                    <option value="partiellement_nuageux">Partiellement nuageux</option>
                    <option value="nuageux">Nuageux</option>
                    <option value="pluvieux">Pluvieux</option>
                  </select>
                </label>

                <label>
                  <span>Auto-seed</span>
                  <select
                    value={simDraft.autoSeed ? 'true' : 'false'}
                    onChange={(event) =>
                      setSimDraft({ ...simDraft, autoSeed: event.target.value === 'true' })
                    }
                    disabled={loadingSim}
                  >
                    <option value="true">Actif</option>
                    <option value="false">Inactif</option>
                  </select>
                </label>
              </div>

              <button
                type="button"
                className="primary-button primary-button--small"
                onClick={onSaveSim}
                disabled={loadingSim}
              >
                Enregistrer la simulation
              </button>

              {simConfig?.derniere_generation ? (
                <p style={{ marginTop: 10, color: '#61718c' }}>
                  Derniere generation: {new Date(simConfig.derniere_generation).toLocaleString('fr-FR')}
                </p>
              ) : null}

              <div className="database-actions">
                <div className="database-card">
                  <div>
                    <strong>Archivage des donnees</strong>
                    <p>Archiver les donnees brutes de plus de 12 mois.</p>
                  </div>
                  <button type="button" className="secondary-button">
                    <Database size={16} />
                    <span>Lancer l&apos;archivage</span>
                  </button>
                </div>
                <div className="database-card database-card--danger">
                  <div>
                    <strong>Purge des logs d&apos;erreurs</strong>
                    <p>Supprimer les journaux systeme de plus de 90 jours.</p>
                  </div>
                  <button type="button" className="danger-button">
                    Purger les logs
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="restricted-box">
              <WifiOff size={18} />
              <p>Les fonctions d&apos;administration sont masquees pour le role utilisateur, conformement a la contrainte FC4.</p>
            </div>
          )}
        </article>

        <article className="panel-card">
          <div className="panel-card__header">
            <div>
              <h3>Architecture cible</h3>
              <p>Front-end React, API serveur, base MySQL et ingestion ESP32.</p>
            </div>
            <Leaf size={18} />
          </div>
          <ul className="plain-list">
            <li>Affichage: SPA React/Vite organisee par onglets.</li>
            <li>Logique: communication AJAX prevue toutes les 5 secondes.</li>
            <li>Donnees: persistance relationnelle structuree autour de 5 tables.</li>
            <li>Securite: mots de passe haches, session, controle de role.</li>
          </ul>
        </article>
      </section>
    </>
  )
}
