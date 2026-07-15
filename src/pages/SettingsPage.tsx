import { Bell, Leaf, Mail, UserCircle2, Shield, Trash2, Plus, WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ToggleRow } from '../components/ui'
import { apiGetUsers, apiCreateUser, apiDeleteUser } from '../api/enspd'
import type { ApiSimulationConfig, ApiUser } from '../api/enspd'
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
  const [users, setUsers] = useState<ApiUser[]>([])
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [showAddUser, setShowAddUser] = useState(false)
  const [newUserName, setNewUserName] = useState('')
  const [newUserEmail, setNewUserEmail] = useState('')
  const [newUserRole, setNewUserRole] = useState('user')
  const [newUserPwd, setNewUserPwd] = useState('')

  const fetchUsers = () => {
    if (selectedRole !== 'administrateur') return
    setLoadingUsers(true)
    apiGetUsers()
      .then(setUsers)
      .catch(() => {})
      .finally(() => setLoadingUsers(false))
  }

  useEffect(() => {
    fetchUsers()
  }, [selectedRole])

  const handleAddUser = async () => {
    if (!newUserName || !newUserEmail || !newUserPwd) return
    try {
      await apiCreateUser({ nom_utilisateur: newUserName, email: newUserEmail, role: newUserRole, mot_de_passe: newUserPwd })
      setShowAddUser(false)
      setNewUserName('')
      setNewUserEmail('')
      setNewUserPwd('')
      fetchUsers()
    } catch (e) {
      alert("Erreur lors de la création de l'utilisateur")
    }
  }

  const handleDeleteUser = async (id: number) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ?')) return
    try {
      await apiDeleteUser(id)
      fetchUsers()
    } catch (e) {
      alert("Erreur lors de la suppression")
    }
  }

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
              <input value={fullName} onChange={(event) => setFullName(event.target.value)} disabled={selectedRole !== 'administrateur'} />
            </label>
            <label>
              <span>Email</span>
              <input value={email} onChange={(event) => setEmail(event.target.value)} disabled={selectedRole !== 'administrateur'} />
            </label>
            {selectedRole === 'administrateur' && (
              <label>
                <span>Nouveau mot de passe</span>
                <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
              </label>
            )}
            <label>
              <span>Langue</span>
              <select value={language} onChange={(event) => setLanguage(event.target.value)}>
                <option>Francais</option>
                <option>English</option>
              </select>
            </label>
          </div>
          {selectedRole === 'administrateur' && (
            <button
              type="button"
              className="primary-button primary-button--small"
              onClick={onSaveProfile}
            >
              Enregistrer le profil
            </button>
          )}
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

        {selectedRole === 'administrateur' && (
          <article className="panel-card panel-card--admin" style={{ gridColumn: '1 / -1' }}>
            <div className="panel-card__header">
              <div>
                <h3>Gestion des Utilisateurs</h3>
                <p>Ajouter, modifier ou révoquer les accès au système ENSPD.</p>
              </div>
              <Shield size={18} />
            </div>
            
            <div style={{ overflowX: 'auto', marginBottom: '16px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #dce3ef', color: '#61718c' }}>
                    <th style={{ padding: '12px 8px' }}>Nom</th>
                    <th style={{ padding: '12px 8px' }}>Email</th>
                    <th style={{ padding: '12px 8px' }}>Rôle</th>
                    <th style={{ padding: '12px 8px' }}>Création</th>
                    <th style={{ padding: '12px 8px', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingUsers ? (
                    <tr><td colSpan={5} style={{ padding: '16px', textAlign: 'center' }}>Chargement...</td></tr>
                  ) : users.map(u => (
                    <tr key={u.id} style={{ borderBottom: '1px solid #f0f4f8' }}>
                      <td style={{ padding: '12px 8px', fontWeight: 500 }}>{u.nom_utilisateur}</td>
                      <td style={{ padding: '12px 8px' }}>{u.email}</td>
                      <td style={{ padding: '12px 8px' }}>
                        <span className={`role-pill ${u.role === 'admin' ? 'admin' : ''}`}>
                          {u.role === 'admin' ? 'Admin' : 'User'}
                        </span>
                      </td>
                      <td style={{ padding: '12px 8px' }}>{new Date(u.date_creation).toLocaleDateString('fr-FR')}</td>
                      <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                        <button type="button" className="icon-button" onClick={() => handleDeleteUser(u.id)} style={{ color: '#d63d31', marginLeft: 'auto' }}>
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {showAddUser ? (
              <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '12px', display: 'grid', gap: '12px' }}>
                <h4 style={{ margin: 0, fontSize: '0.95rem' }}>Nouvel Utilisateur</h4>
                <div className="form-grid">
                  <label>
                    <span>Nom complet</span>
                    <input value={newUserName} onChange={e => setNewUserName(e.target.value)} placeholder="Ex: Jean Dupont" />
                  </label>
                  <label>
                    <span>Email</span>
                    <input type="email" value={newUserEmail} onChange={e => setNewUserEmail(e.target.value)} placeholder="jean@enspd.cm" />
                  </label>
                  <label>
                    <span>Mot de passe provisoire</span>
                    <input type="password" value={newUserPwd} onChange={e => setNewUserPwd(e.target.value)} />
                  </label>
                  <label>
                    <span>Rôle</span>
                    <select value={newUserRole} onChange={e => setNewUserRole(e.target.value)}>
                      <option value="user">Utilisateur (Exploitant)</option>
                      <option value="admin">Administrateur</option>
                    </select>
                  </label>
                </div>
                <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
                  <button type="button" className="primary-button primary-button--small" onClick={handleAddUser}>Créer le compte</button>
                  <button type="button" className="secondary-button" onClick={() => setShowAddUser(false)}>Annuler</button>
                </div>
              </div>
            ) : (
              <button type="button" className="secondary-button" onClick={() => setShowAddUser(true)} style={{ alignSelf: 'flex-start' }}>
                <Plus size={16} />
                <span>Ajouter un utilisateur</span>
              </button>
            )}
          </article>
        )}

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
