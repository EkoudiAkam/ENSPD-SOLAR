import { apiFetch, apiFetchBlob } from './client'

export type BackendRole = 'admin' | 'user'
export type FrontRole = 'administrateur' | 'utilisateur'

export function mapBackendRole(role: BackendRole): FrontRole {
  return role === 'admin' ? 'administrateur' : 'utilisateur'
}

export type ApiLoginResponse = {
  statut: 'ok'
  nom: string
  email: string
  role: BackendRole
}

export async function apiLogin(email: string, motDePasse: string) {
  return apiFetch<ApiLoginResponse>('/api/login', {
    method: 'POST',
    body: {
      email,
      mot_de_passe: motDePasse,
    },
  })
}

export type ApiMeResponse = {
  statut: 'ok'
  id: number
  nom: string
  email: string
  role: BackendRole
}

export async function apiGetMe() {
  return apiFetch<ApiMeResponse>('/api/me')
}

export async function apiLogout() {
  return apiFetch<{ statut: 'ok'; message: string }>('/api/logout', { method: 'POST', body: {} })
}

export type ApiAlert = {
  type: string
  message: string
  niveau: 'info' | 'warning' | 'error'
  date_alerte: string
}

export type ApiLatest = {
  tension: number
  courant: number
  puissance: number
  temperature: number
  temperature_ambiante?: number
  humidite: number
  ensoleillement: number
  tension_batt: number
  charge_batterie_pct: number
  consommation_estimee_w: number
  rendement: number
  meteo: string
  source: 'simulation' | 'iot'
  statut_systeme: string
  alertes: ApiAlert[]
  capteurs_ok: number
  capteurs_ko: number
  date_mesure: string
}

export async function apiGetLatest() {
  return apiFetch<ApiLatest>('/api/get_latest')
}

export type ApiHistoriqueRow = {
  date_mesure: string
  tension: number
  courant: number
  puissance: number
  energie_wh: number
  temperature_panneau: number
  humidite: number
  ensoleillement: number
  tension_batterie: number
  charge_batterie_pct: number
  consommation_estimee_w: number
  rendement: number
  meteo: string
  statut_systeme: string
  source: 'simulation' | 'iot'
}

export type ApiHistorique = {
  labels: string[]
  puissance: number[]
  tension: number[]
  consommation: number[]
  energie_produite: number
  energie_consommee: number
  rendement_moyen: number
  date_debut: string
  date_fin: string
  rows: ApiHistoriqueRow[]
}

export async function apiGetHistorique(jours: number, date_debut?: string, date_fin?: string) {
  const params = new URLSearchParams({ jours: String(jours), format: 'json' })
  if (date_debut) params.append('date_debut', date_debut)
  if (date_fin) params.append('date_fin', date_fin)
  return apiFetch<ApiHistorique>(`/api/get_historique?${params.toString()}`)
}

export async function apiDownloadHistoriqueCsv(jours: number, date_debut?: string, date_fin?: string) {
  const params = new URLSearchParams({ jours: String(jours), format: 'csv' })
  if (date_debut) params.append('date_debut', date_debut)
  if (date_fin) params.append('date_fin', date_fin)
  return apiFetchBlob(`/api/get_historique?${params.toString()}`)
}

export type ApiCapteur = {
  id: number
  nom: string
  type: string
  unite: string
  etat: 'marche' | 'hors_ligne' | 'defectueux'
  derniere_lecture: string | null
}

export type ApiCapteurs = {
  total: number
  en_marche: number
  defectueux: number
  capteurs: ApiCapteur[]
  a_controler: Array<{ nom: string; etat: string }>
}

export async function apiGetCapteurs() {
  return apiFetch<ApiCapteurs>('/api/get_capteurs')
}

export type ApiSimulationConfig = {
  id: number
  nom: string
  localisation: string
  puissance_nominale_wc: number
  nombre_panneaux: number
  puissance_par_panneau_wc: number
  surface_totale_m2: number
  rendement_nominal_pct: number
  capacite_batterie_wh: number
  tension_batterie_nominale: number
  statut: string
  mode_source: 'simulation' | 'iot' | 'hybride'
  meteo: string
  facteur_nuage: number
  intervalle_secondes: number
  charge_batterie_initiale_pct: number
  charge_min_pct: number
  charge_max_pct: number
  auto_seed: number
  derniere_generation: string | null
}

export async function apiGetSimulationConfig() {
  return apiFetch<ApiSimulationConfig>('/api/simulation/config')
}

export async function apiUpdateSimulationConfig(payload: {
  mode_source?: string
  meteo?: string
  facteur_nuage?: number
  intervalle_secondes?: number
  charge_batterie_initiale_pct?: number
  auto_seed?: boolean
}) {
  return apiFetch<ApiSimulationConfig>('/api/simulation/config', {
    method: 'POST',
    body: payload as Record<string, unknown>,
  })
}

export type ApiUser = {
  id: number
  nom_utilisateur: string
  email: string
  role: string
  date_creation: string
}

export async function apiGetUsers() {
  return apiFetch<ApiUser[]>('/api/utilisateurs')
}

export async function apiCreateUser(payload: Partial<ApiUser> & { mot_de_passe: string }) {
  return apiFetch<{ statut: 'ok'; message: string }>('/api/utilisateurs', {
    method: 'POST',
    body: payload as Record<string, unknown>,
  })
}

export async function apiUpdateUser(id: number, payload: Partial<ApiUser> & { mot_de_passe?: string }) {
  return apiFetch<{ statut: 'ok'; message: string }>(`/api/utilisateurs/${id}`, {
    method: 'PUT',
    body: payload as Record<string, unknown>,
  })
}

export async function apiDeleteUser(id: number) {
  return apiFetch<{ statut: 'ok'; message: string }>(`/api/utilisateurs/${id}`, {
    method: 'DELETE',
  })
}

