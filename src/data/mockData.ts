import type {
  ActivityItem,
  AlertItem,
  MeasurementPoint,
  Role,
  SensorCard,
  Thresholds,
  WeeklyRecord,
} from '../types'

export const navItems = [
  { id: 'overview', label: "Vue d'ensemble" },
  { id: 'history', label: 'Historique' },
  { id: 'sensors', label: 'Capteurs' },
  { id: 'settings', label: 'Parametres' },
] as const

export const demoAccounts: Record<
  Role,
  { identifier: string; password: string; name: string; email: string }
> = {
  utilisateur: {
    identifier: 'exploitant.enspd',
    password: 'enspd2026',
    name: 'Jean Dupont',
    email: 'jean.dupont@enspd.cm',
  },
  administrateur: {
    identifier: 'admin.enspd',
    password: 'admin2026',
    name: 'Dr. Ange Ngimbus',
    email: 'admin@enspd.cm',
  },
}

export const featureBlocks = [
  {
    title: 'Fonctions de service',
    items: [
      'FP1: affichage temps reel des mesures photovoltaïques',
      'FP2: restitution historisee des performances',
      'FC2: alertes, notifications et acquittement des incidents',
      'FC3: export CSV pour analyse externe',
    ],
  },
  {
    title: 'Contraintes de conception',
    items: [
      'FC1: authentification securisee avec gestion de session',
      'FC4: distinction des roles utilisateur et administrateur',
      'FC5: experience responsive ordinateur et smartphone',
      'FC6: architecture prete pour la persistance MySQL',
    ],
  },
  {
    title: 'Acteurs',
    items: [
      'Utilisateur exploitant: consultation, historique, profil et export',
      'Administrateur: comptes, seuils, configuration et journal',
      'ESP32: envoi periodique des mesures au serveur',
      'Front-end: simulation autonome si le materiel est indisponible',
    ],
  },
]

export const umlBlocks = [
  "Cas d'utilisation: perimetre fonctionnel et roles des acteurs",
  'Classes: Utilisateur, Administrateur, Capteur, Mesure, Alerte, JournalActivite, Dashboard',
  'Sequence: authentification, acquisition ESP32 et rafraichissement AJAX toutes les 5 secondes',
]

export const databaseTables = [
  'utilisateurs: id, nom_utilisateur, email, mot_de_passe, role, date_creation',
  'capteurs: id, nom, type, unite, etat',
  'mesures: id, capteur_id, tension, courant, puissance, temperature, humidite, ensoleillement, date_mesure',
  'alertes: id, type, message, niveau, capteur_id, date_alerte',
  'journal_activite: id, date_evenement, type, severite, source, message',
]

export const testCases = [
  'T1: connexion valide -> acces au dashboard',
  "T2: mot de passe incorrect -> message d'erreur",
  'T3: reception ESP32 -> mise a jour des KPIs en temps reel',
  'T4: tension sous le seuil -> alerte + notification',
  'T5: changement de periode -> graphique mis a jour',
  'T6: export CSV -> telechargement du fichier',
  'T7: acces admin par utilisateur -> fonctions refusees',
]

export const baseWeeklyHistory: WeeklyRecord[] = [
  { label: 'Lun', produced: 21.4, consumed: 16.3 },
  { label: 'Mar', produced: 28.6, consumed: 23.1 },
  { label: 'Mer', produced: 35.2, consumed: 24.9 },
  { label: 'Jeu', produced: 41.7, consumed: 29.1 },
  { label: 'Ven', produced: 24.5, consumed: 35.2 },
  { label: 'Sam', produced: 31.8, consumed: 20.7 },
  { label: 'Dim', produced: 37.6, consumed: 26.3 },
]

export const monthlyHistory: WeeklyRecord[] = [
  { label: 'S1', produced: 204.5, consumed: 171.2 },
  { label: 'S2', produced: 226.8, consumed: 179.7 },
  { label: 'S3', produced: 238.2, consumed: 188.4 },
  { label: 'S4', produced: 251.6, consumed: 197.3 },
]

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value))

export const round = (value: number) => Math.round(value * 10) / 10

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min)

export const formatHour = (timestamp: string) =>
  new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp))

export const formatDateTime = (timestamp: string) =>
  new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp))

export const getEfficiencyLabel = (efficiency: number) => {
  if (efficiency >= 96) return 'Optimal'
  if (efficiency >= 82) return 'Modere'
  return 'Deficit'
}

export const getMetricStatus = (label: string, value: number) => {
  if (label === 'Tension' && value >= 32 && value <= 37) return 'Stable'
  if (label === 'Courant' && value >= 8) return 'Optimal'
  if (label === 'Puissance' && value >= 250) return 'Produisant'
  if (label === 'Temperature' && value >= 45) return 'Elevee'
  if (label === 'Temperature') return 'Controlee'
  if (label === 'Humidite' && value <= 55) return 'Normale'
  return 'Stable'
}

export const buildMeasurement = (
  previous: MeasurementPoint | null,
  timestamp: Date,
): MeasurementPoint => {
  const voltage = round(
    clamp((previous?.voltage ?? 34.2) + randomBetween(-1.2, 1.2), 31.5, 37.6),
  )
  const current = round(
    clamp((previous?.current ?? 8.45) + randomBetween(-0.55, 0.55), 6.8, 9.8),
  )
  const temperature = round(
    clamp((previous?.temperature ?? 42.5) + randomBetween(-1.4, 1.4), 38.5, 49.5),
  )
  const irradiance = Math.round(
    clamp((previous?.irradiance ?? 850) + randomBetween(-85, 85), 420, 960),
  )
  const humidity = Math.round(
    clamp((previous?.humidity ?? 45) + randomBetween(-3.5, 3.5), 32, 62),
  )
  const power = round(voltage * current)
  const producedEnergy = round(clamp(power / 6.4, 16, 46))
  const consumedEnergy = round(clamp(producedEnergy * randomBetween(0.68, 0.93), 14, 40))
  const efficiency = round(
    clamp(
      72 + irradiance / 36 - humidity * 0.22 - Math.max(temperature - 43, 0) * 1.1,
      71,
      99,
    ),
  )

  return {
    timestamp: timestamp.toISOString(),
    voltage,
    current,
    power,
    temperature,
    irradiance,
    humidity,
    producedEnergy,
    consumedEnergy,
    efficiency,
  }
}

export const createRealtimeSeries = () => {
  const now = Date.now()
  const points: MeasurementPoint[] = []
  let previous: MeasurementPoint | null = null

  for (let index = 0; index < 8; index += 1) {
    const pointDate = new Date(now - (7 - index) * 2 * 60 * 60 * 1000)
    previous = buildMeasurement(previous, pointDate)
    points.push(previous)
  }

  return points
}

export const buildTodayHistory = (series: MeasurementPoint[]) =>
  series.map((point) => ({
    label: formatHour(point.timestamp),
    produced: point.producedEnergy,
    consumed: point.consumedEnergy,
  }))

export const buildSensorCards = (latest: MeasurementPoint): SensorCard[] => [
  {
    id: 'T-01',
    name: 'Sonde Thermique T-01',
    value: `${latest.temperature} °C`,
    detail: 'Lecture actuelle',
    status: 'online',
  },
  {
    id: 'IRR-01',
    name: 'Pyranometre IRR-01',
    value: `${latest.irradiance} W/m²`,
    detail: 'Lecture actuelle',
    status: 'online',
  },
  {
    id: 'T-02',
    name: 'Sonde Thermique T-02',
    value: '-- °C',
    detail: 'Derniere lecture',
    status: 'offline',
  },
  {
    id: 'BAT-01',
    name: 'Batterie BAT-01',
    value: `${latest.voltage} V`,
    detail: 'Tension batterie',
    status: 'online',
  },
  {
    id: 'CUR-01',
    name: 'Capteur Courant CUR-01',
    value: `${latest.current} A`,
    detail: 'Courant de ligne',
    status: 'online',
  },
  {
    id: 'HUM-01',
    name: 'Sonde Hygrometrique HUM-01',
    value: `${latest.humidity} %`,
    detail: 'Humidite ambiante',
    status: 'online',
  },
  {
    id: 'INV-02',
    name: 'Controleur Onduleur INV-02',
    value: 'Erreur capteur',
    detail: 'Maintenance requise',
    status: 'fault',
  },
  {
    id: 'ANM-01',
    name: 'Analyseur Energie ANM-01',
    value: 'Verification',
    detail: 'Trame incomplete',
    status: 'fault',
  },
]

export const buildAlerts = (latest: MeasurementPoint, thresholds: Thresholds): AlertItem[] => {
  const alertItems: AlertItem[] = []

  if (latest.voltage <= thresholds.lowBattery + 0.8) {
    alertItems.push({
      id: 'low-voltage',
      level: 'error',
      title: 'Defaut onduleur',
      message: `Chute de tension detectee sur la batterie principale (${latest.voltage} V).`,
      time: 'Il y a 2 min',
    })
  } else {
    alertItems.push({
      id: 'production-peak',
      level: 'info',
      title: 'Pic de production',
      message: `Nouveau pic journalier atteint: ${latest.power} W.`,
      time: 'Il y a 1 h',
    })
  }

  if (latest.temperature >= thresholds.criticalTemperature - 18) {
    alertItems.push({
      id: 'temperature-warning',
      level: 'warning',
      title: 'Temperature panneau',
      message: `La temperature moyenne approche le seuil d'alerte (${latest.temperature} °C).`,
      time: 'Il y a 15 min',
    })
  }

  if (latest.efficiency <= thresholds.minEfficiency + 12) {
    alertItems.push({
      id: 'efficiency-drop',
      level: 'warning',
      title: 'Rendement en baisse',
      message: `Le rendement instantane est de ${latest.efficiency} %, surveillance recommandee.`,
      time: 'Il y a 6 min',
    })
  }

  alertItems.push({
    id: 'sensor-offline',
    level: 'error',
    title: 'Sonde T-02 deconnectee',
    message: 'Perte de signal detectee sur le bus de communication B.',
    time: '10:45',
  })

  return alertItems.slice(0, 4)
}

export const buildActivityLog = (latest: MeasurementPoint): ActivityItem[] => [
  {
    id: 'offline',
    level: 'error',
    time: '10:45',
    title: 'Sonde T-02 deconnectee',
    message: 'Perte de signal detectee sur le bus de communication B.',
  },
  {
    id: 'firmware',
    level: 'info',
    time: '09:12',
    title: 'Mise a jour firmware reussie',
    message: 'Pyranometre IRR-01 mis a jour vers v2.4.1.',
  },
  {
    id: 'live',
    level: 'warning',
    time: 'Maintenant',
    title: 'Acquisition temps reel active',
    message: `Mesure recue: ${latest.power} W, ${latest.irradiance} W/m², ${latest.temperature} °C.`,
  },
]
