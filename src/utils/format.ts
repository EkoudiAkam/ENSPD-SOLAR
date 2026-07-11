export const formatHour = (timestamp: string) =>
  new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(
    new Date(timestamp),
  )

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

