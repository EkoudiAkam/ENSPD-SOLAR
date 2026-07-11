import { CalendarDays, Download } from 'lucide-react'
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
import type { HistoryPeriod } from '../types'
import { formatDateTime, getEfficiencyLabel } from '../utils/format'

type HistoryPageProps = {
  historyPeriod: HistoryPeriod
  setHistoryPeriod: (period: HistoryPeriod) => void
  chartData: Array<{ label: string; produced: number; consumed: number }>
  tableRows: Array<{
    timestamp: string
    producedKwh: number
    consumedKwh: number
    efficiency: number
  }>
  loading: boolean
  onExportCsv: () => void
}

export function HistoryPage({
  historyPeriod,
  setHistoryPeriod,
  chartData,
  tableRows,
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

          <label className="date-input">
            <CalendarDays size={16} />
            <input type="date" />
          </label>
        </div>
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
