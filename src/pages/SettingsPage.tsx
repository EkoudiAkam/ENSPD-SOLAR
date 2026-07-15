import { Bell, Leaf, Mail, UserCircle2, WifiOff } from 'lucide-react'
import { ToggleRow } from '../components/ui'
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
  loadingSim: boolean
  setFullName: (value: string) => void
  setEmail: (value: string) => void
  setNewPassword: (value: string) => void
  setLanguage: (value: string) => void
  setEmailAlertsEnabled: (value: boolean) => void
  setSmsAlertsEnabled: (value: boolean) => void
  profileMessage: string
  onSaveProfile: () => void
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
  loadingSim,
  setFullName,
  setEmail,
  setNewPassword,
  setLanguage,
  setEmailAlertsEnabled,
  setSmsAlertsEnabled,
  profileMessage,
  onSaveProfile,
}: SettingsPageProps) {
  const emailPreview = email
    ? `Les alertes critiques seront envoyees a ${email}.`
    : "Aucune adresse mail n'est encore enregistree."

  return (
    <>
      <section className="page-header">
        <div>
          <h2>Parametres du Systeme</h2>
          <p>Gere le profil utilisateur, les notifications et les informations techniques utiles a l&apos;exploitation.</p>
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
              <p>Canaux d&apos;alerte en fonction de la criticite et message par mail.</p>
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
          <div className="mail-preview">
            <div className="mail-preview__header">
              <Mail size={18} />
              <strong>Message par mail</strong>
            </div>
            <p>{emailPreview}</p>
            <p>Objet: Alerte supervision solaire ENSPD</p>
          </div>
        </article>

        <article className="panel-card panel-card--admin">
          <div className="panel-card__header">
            <div>
              <h3>Partie Utilisateur</h3>
              <p>Resume du compte actif et des droits associes.</p>
            </div>
            <UserCircle2 size={18} />
          </div>
          <ul className="plain-list plain-list--tight">
            <li>Compte courant: {fullName || 'Utilisateur ENSPD'}</li>
            <li>Role actif: {selectedRole === 'administrateur' ? 'Administrateur' : 'Utilisateur'}</li>
            <li>Langue d&apos;interface: {language}</li>
            <li>Canal prioritaire: {emailAlertsEnabled ? 'Email' : smsAlertsEnabled ? 'SMS' : 'Aucun canal actif'}</li>
          </ul>
        </article>

        <article className="panel-card">
          <div className="panel-card__header">
            <div>
              <h3>Plateforme Technique</h3>
              <p>Informations de supervision disponibles sans meteo ni auto-seed.</p>
            </div>
            <Leaf size={18} />
          </div>
          {selectedRole === 'administrateur' ? (
            simConfig ? (
              <ul className="plain-list plain-list--tight">
                <li>Nom de l&apos;installation: {simConfig.nom}</li>
                <li>Mode source: {simConfig.mode_source}</li>
                <li>Intervalle de collecte: {simConfig.intervalle_secondes} s</li>
                <li>Nombre de panneaux: {simConfig.nombre_panneaux}</li>
                <li>Rendement nominal: {simConfig.rendement_nominal_pct} %</li>
                <li>Tension batterie nominale: {simConfig.tension_batterie_nominale} V</li>
                {simConfig.derniere_generation ? (
                  <li>Derniere mise a jour backend: {new Date(simConfig.derniere_generation).toLocaleString('fr-FR')}</li>
                ) : null}
              </ul>
            ) : (
              <div className="restricted-box">
                <WifiOff size={18} />
                <p>{loadingSim ? 'Chargement des informations techniques...' : 'Aucune information technique disponible pour le moment.'}</p>
              </div>
            )
          ) : (
            <div className="restricted-box">
              <WifiOff size={18} />
              <p>Les informations techniques detaillees sont reservees au role administrateur.</p>
            </div>
          )}
        </article>
      </section>
    </>
  )
}
