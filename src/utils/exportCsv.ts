import { formatDateTime } from '../data/mockData'
import type { MeasurementPoint } from '../types'

export const exportRowsToCsv = (rows: MeasurementPoint[]) => {
  const header = [
    'date_mesure',
    'tension',
    'courant',
    'puissance',
    'temperature',
    'humidite',
    'ensoleillement',
    'energie_produite',
    'energie_consommee',
    'efficacite',
  ]

  const lines = rows.map((row) =>
    [
      formatDateTime(row.timestamp),
      row.voltage,
      row.current,
      row.power,
      row.temperature,
      row.humidity,
      row.irradiance,
      row.producedEnergy,
      row.consumedEnergy,
      row.efficiency,
    ].join(','),
  )

  const csvContent = [header.join(','), ...lines].join('\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'enspd-panels-solar-mesures.csv'
  link.click()
  window.URL.revokeObjectURL(url)
}
