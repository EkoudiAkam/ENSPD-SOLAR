import { Download, Zap, Activity, Shield } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { SummaryCard } from '../components/ui'
import type { HistoryPeriod } from '../types'
import { formatDateTime, getEfficiencyLabel } from '../utils/format'

type HistoryPageProps = {
  historyPeriod: HistoryPeriod
  setHistoryPeriod: (period: HistoryPeriod) => void
  customStartDate?: string
  setCustomStartDate?: (date: string) => void
  customEndDate?: string
  setCustomEndDate?: (date: string) => void
  chartData: Array<{ label: string; produced: number; consumed: number }>
  tableRows: Array<{
    timestamp: string
    producedKwh: number
    consumedKwh: number
    efficiency: number
  }>
  totals: {
    produced: number
    consumed: number
    efficiency: number
  }
  loading: boolean
  onExportCsv: () => void
}

export function HistoryPage({
  historyPeriod,
  setHistoryPeriod,
  customStartDate,
  setCustomStartDate,
  customEndDate,
  setCustomEndDate,
  chartData,
  tableRows,
  totals,
  loading,
  onExportCsv,
}: HistoryPageProps) {
  return (
    <>
      <section className="page-header">
        <div>
          <h2>Historique des Performances</h2>
          <p>Analyse comparative des donnees energetiques du campus.</p>
        </div>
        <div className="page-header__controls">
          <div className="period-switch">
            <button type="button" className={historyPeriod === 'today' ? 'is-active' : ''} onClick={() => setHistoryPeriod('today')}>
              Aujourd&apos;hui
            </button>
            <button type="button" className={historyPeriod === '7d' ? 'is-active' : ''} onClick={() => setHistoryPeriod('7d')}>
              7 jours
            </button>
            <button type="button" className={historyPeriod === '30d' ? 'is-active' : ''} onClick={() => setHistoryPeriod('30d')}>
              30 jours
            </button>
          </div>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <label style={{ fontSize: '0.85rem', color: '#61718c', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>Date :</span>
              <input 
                type="date" 
                value={customStartDate || ''} 
                onChange={(e) => { 
                  setCustomStartDate?.(e.target.value)
                  setCustomEndDate?.(e.target.value)
                  setHistoryPeriod('custom') 
                }} 
                style={{ padding: '6px', borderRadius: '6px', border: '1px solid #dce3ef' }}
              />
            </label>
            <label style={{ fontSize: '0.85rem', color: '#61718c', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>Semaine :</span>
              <input 
                type="week"
                onChange={(e) => {
                  const val = e.target.value
                  if (!val) return
                  // Extract year and week
                  const [year, weekStr] = val.split('-W')
                  const w = parseInt(weekStr, 10)
                  // Simple approximation for week start (Monday) and end (Sunday)
                  const simple = new Date(parseInt(year, 10), 0, 1 + (w - 1) * 7)
                  const day = simple.getDay()
                  const start = new Date(simple)
                  start.setDate(simple.getDate() - day + (day === 0 ? -6 : 1))
                  const end = new Date(start)
                  end.setDate(start.getDate() + 6)
                  
                  setCustomStartDate?.(start.toISOString().split('T')[0])
                  setCustomEndDate?.(end.toISOString().split('T')[0])
                  setHistoryPeriod('custom')
                }}
                style={{ padding: '6px', borderRadius: '6px', border: '1px solid #dce3ef' }}
              />
            </label>
          </div>
        </div>
      </section>

      <section className="sensor-summary" style={{ marginBottom: '24px' }}>
        <SummaryCard title="Énergie Produite (kWh)" value={Number(totals.produced.toFixed(2))} icon={Zap} positive />
        <SummaryCard title="Énergie Consommée (kWh)" value={Number(totals.consumed.toFixed(2))} icon={Activity} />
        <SummaryCard title="Rendement Moyen (%)" value={Number(totals.efficiency.toFixed(1))} icon={Shield} />
      </section>

      <article className="panel-card history-card">
        <div className="panel-card__header">
          <div>
            <h3>Energie Produite vs Consommee</h3>
            <p>Comparaison par periode selectionnee.</p>
          </div>
          {loading ? <span>Chargement...</span> : null}
        </div>
        <ResponsiveContainer width="100%" height={330}>
          <BarChart data={chartData}>
            <CartesianGrid vertical={false} stroke="#e3e7ef" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} />
            <YAxis tickLine={false} axisLine={false} />
            <Tooltip />
            <Legend />
            <Bar dataKey="produced" fill="#52d39f" radius={[8, 8, 0, 0]} name="Produite (kWh)" />
            <Bar dataKey="consumed" fill="#f2b705" radius={[8, 8, 0, 0]} name="Consommee (kWh)" />
          </BarChart>
        </ResponsiveContainer>
      </article>

      <article className="panel-card history-card">
        <div className="panel-card__header">
          <div>
            <h3>Journal des Mesures</h3>
            <p>Derniers releves horodates pour export et analyse.</p>
          </div>
          <button type="button" className="secondary-button" onClick={onExportCsv} disabled={loading}>
            <Download size={16} />
            <span>Exporter CSV</span>
          </button>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Date & Heure</th>
                <th>Energie Produite (kWh)</th>
                <th>Energie Consommee (kWh)</th>
                <th>Efficacite (%)</th>
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((row) => {
                const label = getEfficiencyLabel(row.efficiency)

                return (
                  <tr key={row.timestamp}>
                    <td>{formatDateTime(row.timestamp)}</td>
                    <td>{row.producedKwh.toFixed(2)}</td>
                    <td>{row.consumedKwh.toFixed(2)}</td>
                    <td>{row.efficiency.toFixed(1)}</td>
                    <td>
                      <span className={`status-chip status-chip--${label.toLowerCase()}`}>
                        {label}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </article>
    </>
  )
}
