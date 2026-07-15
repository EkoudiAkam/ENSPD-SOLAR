export type Role = 'utilisateur' | 'administrateur'
export type View = 'overview' | 'history' | 'sensors' | 'settings'
export type HistoryPeriod = 'today' | '7d' | '30d' | 'custom'
export type SensorStatus = 'online' | 'offline' | 'fault'
export type AlertLevel = 'info' | 'warning' | 'error'

export type MeasurementPoint = {
  timestamp: string
  voltage: number
  current: number
  power: number
  temperature: number
  irradiance: number
  humidity: number
  producedEnergy: number
  consumedEnergy: number
  efficiency: number
}

export type WeeklyRecord = {
  label: string
  produced: number
  consumed: number
}

export type SensorCard = {
  id: string
  name: string
  value: string
  detail: string
  status: SensorStatus
}

export type AlertItem = {
  id: string
  level: AlertLevel
  title: string
  message: string
  time: string
}

export type ActivityItem = {
  id: string
  level: AlertLevel
  time: string
  title: string
  message: string
}

export type Thresholds = {
  criticalTemperature: number
  minEfficiency: number
  lowBattery: number
}
