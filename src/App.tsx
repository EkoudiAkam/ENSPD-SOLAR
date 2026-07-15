import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'
import { BrandMark, TopBar } from './components/ui'
import { navItems } from './data/mockData'
import { demoCredentials } from './data/demoCredentials'
import { HistoryPage } from './pages/HistoryPage'
import { LoginPage } from './pages/LoginPage'
import { OverviewPage } from './pages/OverviewPage'
import { SensorsPage } from './pages/SensorsPage'
import { SettingsPage } from './pages/SettingsPage'
import type { HistoryPeriod, MeasurementPoint, Role, View } from './types'
import {
  apiDownloadHistoriqueCsv,
  apiGetCapteurs,
  apiGetHistorique,
  apiGetLatest,
  apiGetMe,
  apiGetSimulationConfig,
  apiLogin,
  apiLogout,
  mapBackendRole,
  type ApiAlert,
  type ApiCapteurs,
  type ApiHistoriqueRow,
  type ApiSimulationConfig,
} from './api/enspd'
import { downloadBlob } from './utils/download'
import { formatHour } from './utils/format'

const preferencesStorageKey = 'enspd-monitoring-preferences'

type StoredPreferences = {
  fullName: string
  email: string
  language: string
  emailAlertsEnabled: boolean
  smsAlertsEnabled: boolean
}

function loadStoredPreferences(): StoredPreferences {
  const defaults: StoredPreferences = {
    fullName: 'Admin ENSPD',
    email: '',
    language: 'Francais',
    emailAlertsEnabled: true,
    smsAlertsEnabled: false,
  }

  if (typeof window === 'undefined') return defaults

  try {
    const raw = window.localStorage.getItem(preferencesStorageKey)
    if (!raw) return defaults

    const parsed = JSON.parse(raw) as Partial<StoredPreferences>
    return {
      fullName: parsed.fullName || defaults.fullName,
      email: parsed.email || defaults.email,
      language: parsed.language || defaults.language,
      emailAlertsEnabled:
        typeof parsed.emailAlertsEnabled === 'boolean'
          ? parsed.emailAlertsEnabled
          : defaults.emailAlertsEnabled,
      smsAlertsEnabled:
        typeof parsed.smsAlertsEnabled === 'boolean'
          ? parsed.smsAlertsEnabled
          : defaults.smsAlertsEnabled,
    }
  } catch {
    return defaults
  }
}

function App() {
  const storedPreferences = useMemo(() => loadStoredPreferences(), [])
  const defaultRoleCredentials = demoCredentials.administrateur

  const [authResolved, setAuthResolved] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [activeView, setActiveView] = useState<View>('overview')
  const [historyPeriod, setHistoryPeriod] = useState<HistoryPeriod>('today')
  const [customStartDate, setCustomStartDate] = useState<string>('')
  const [customEndDate, setCustomEndDate] = useState<string>('')
  const [selectedRole, setSelectedRole] = useState<Role>('administrateur')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [loginEmail, setLoginEmail] = useState(defaultRoleCredentials.email)
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [profileMessage, setProfileMessage] = useState('')
  const [fullName, setFullName] = useState(storedPreferences.fullName)
  const [profileEmail, setProfileEmail] = useState(storedPreferences.email || defaultRoleCredentials.email)
  const [newPassword, setNewPassword] = useState('')
  const [language, setLanguage] = useState(storedPreferences.language)
  const [emailAlertsEnabled, setEmailAlertsEnabled] = useState(storedPreferences.emailAlertsEnabled)
  const [smsAlertsEnabled, setSmsAlertsEnabled] = useState(storedPreferences.smsAlertsEnabled)
  const [lastUpdated, setLastUpdated] = useState(() => new Date())
  const [alertsApi, setAlertsApi] = useState<ApiAlert[]>([])
  const [realtimeSeries, setRealtimeSeries] = useState<MeasurementPoint[]>(() => [
    {
      timestamp: new Date().toISOString(),
      voltage: 0,
      current: 0,
      power: 0,
      temperature: 0,
      irradiance: 0,
      humidity: 0,
      producedEnergy: 0,
      consumedEnergy: 0,
      efficiency: 0,
    },
  ])

  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyChartData, setHistoryChartData] = useState<Array<{ label: string; produced: number; consumed: number }>>([])
  const [historyTableRows, setHistoryTableRows] = useState<Array<{ timestamp: string; producedKwh: number; consumedKwh: number; efficiency: number }>>([])
  const [historyTotals, setHistoryTotals] = useState({ produced: 0, consumed: 0, efficiency: 0 })

  const [sensorsLoading, setSensorsLoading] = useState(false)
  const [sensorsData, setSensorsData] = useState<ApiCapteurs | null>(null)

  const [simLoading, setSimLoading] = useState(false)
  const [simConfig, setSimConfig] = useState<ApiSimulationConfig | null>(null)

  useEffect(() => {
    let cancelled = false

    const restoreSession = async () => {
      try {
        const result = await apiGetMe()
        if (cancelled) return

        const role = mapBackendRole(result.role)
        setAuthenticated(true)
        setSelectedRole(role)
        setFullName(result.nom)
        setProfileEmail(result.email)
        setLoginEmail(result.email)
      } catch {
        if (!cancelled) {
          setAuthenticated(false)
        }
      } finally {
        if (!cancelled) {
          setAuthResolved(true)
        }
      }
    }

    void restoreSession()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    window.localStorage.setItem(
      preferencesStorageKey,
      JSON.stringify({
        fullName,
        email: profileEmail,
        language,
        emailAlertsEnabled,
        smsAlertsEnabled,
      }),
    )
  }, [emailAlertsEnabled, fullName, language, profileEmail, smsAlertsEnabled])

  useEffect(() => {
    if (!authenticated) return undefined

    const interval = window.setInterval(() => {
      apiGetLatest()
        .then((data) => {
          setAlertsApi(data.alertes ?? [])
          setLastUpdated(new Date())

          setRealtimeSeries((previous) => {
            const nextPoint: MeasurementPoint = {
              timestamp: data.date_mesure,
              voltage: data.tension,
              current: data.courant,
              power: data.puissance,
              temperature: data.temperature,
              irradiance: data.ensoleillement,
              humidity: data.humidite,
              producedEnergy: 0,
              consumedEnergy: 0,
              efficiency: data.rendement,
            }

            const last = previous[previous.length - 1]
            const shouldAppend = !last || last.timestamp !== nextPoint.timestamp
            const next = shouldAppend ? [...previous, nextPoint] : [...previous.slice(0, -1), nextPoint]
            return next.slice(-120)
          })
        })
        .catch(() => {})
    }, 5000)

    apiGetLatest()
      .then((data) => {
        setAlertsApi(data.alertes ?? [])
        setLastUpdated(new Date())
        setRealtimeSeries([
          {
            timestamp: data.date_mesure,
            voltage: data.tension,
            current: data.courant,
            power: data.puissance,
            temperature: data.temperature,
            irradiance: data.ensoleillement,
            humidity: data.humidite,
            producedEnergy: 0,
            consumedEnergy: 0,
            efficiency: data.rendement,
          },
        ])
      })
      .catch(() => {})

    return () => window.clearInterval(interval)
  }, [authenticated])

  const latestMeasurement = realtimeSeries[realtimeSeries.length - 1]

  const alerts = useMemo(() => {
    return (alertsApi ?? []).slice(0, 6).map((alert) => {
      const time = new Date(alert.date_alerte).toLocaleString('fr-FR')
      return {
        id: `${alert.type}-${alert.date_alerte}`,
        level: alert.niveau,
        title: alert.type,
        message: alert.message,
        time,
      }
    })
  }, [alertsApi])

  const handleRoleChange = (role: Role) => {
    const credentials = demoCredentials[role]
    setSelectedRole(role)
    setLoginEmail(credentials.email)
    setLoginPassword('')
    setLoginError('')
  }

  const handleLogin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoginError('')
    setProfileMessage('')

    apiLogin(loginEmail, loginPassword)
      .then((result) => {
        setAuthenticated(true)
        setSelectedRole(mapBackendRole(result.role))
        setFullName(result.nom)
        setProfileEmail(result.email)
        setLoginEmail(result.email)
        setLoginPassword('')
        setActiveView('overview')
        setMobileMenuOpen(false)
        setLastUpdated(new Date())
      })
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : 'Connexion impossible'
        setLoginError(message)
      })
  }

  const handleLogout = () => {
    apiLogout().catch(() => {})
    setAuthenticated(false)
    setMobileMenuOpen(false)
    setLoginPassword('')
  }

  useEffect(() => {
    if (!authenticated) return
    if (activeView !== 'history') return

    let cancelled = false
    const historyDays = historyPeriod === '30d' ? 30 : historyPeriod === '7d' ? 7 : 1

    const loadHistory = async () => {
      setHistoryLoading(true)

      try {
        const data = await apiGetHistorique(historyDays, historyPeriod === 'custom' ? customStartDate : undefined, historyPeriod === 'custom' ? customEndDate : undefined)
        if (cancelled) return

        const { chartData, tableRows, totalProducedKwh, totalConsumedKwh, averageEfficiency } = buildHistoryViews(data.rows, historyPeriod)
        setHistoryChartData(chartData)
        setHistoryTableRows(tableRows)
        setHistoryTotals({ produced: totalProducedKwh, consumed: totalConsumedKwh, efficiency: averageEfficiency })
      } catch {
        if (!cancelled) {
          setHistoryChartData([])
          setHistoryTableRows([])
        }
      } finally {
        if (!cancelled) {
          setHistoryLoading(false)
        }
      }
    }

    void loadHistory()

    return () => {
      cancelled = true
    }
  }, [activeView, authenticated, historyPeriod, customStartDate, customEndDate])

  useEffect(() => {
    if (!authenticated) return
    if (activeView !== 'sensors') return

    let cancelled = false

    const loadSensors = async () => {
      setSensorsLoading(true)

      try {
        const data = await apiGetCapteurs()
        if (!cancelled) {
          setSensorsData(data)
        }
      } catch {
        if (!cancelled) {
          setSensorsData(null)
        }
      } finally {
        if (!cancelled) {
          setSensorsLoading(false)
        }
      }
    }

    void loadSensors()

    return () => {
      cancelled = true
    }
  }, [activeView, authenticated, selectedRole])

  useEffect(() => {
    if (!authenticated) return
    if (activeView !== 'settings') return

    let cancelled = false

    const loadSimulationConfig = async () => {
      setSimLoading(true)

      try {
        const data = await apiGetSimulationConfig()
        if (cancelled) return

        setSimConfig(data)
      } catch {
        if (!cancelled) {
          setSimConfig(null)
        }
      } finally {
        if (!cancelled) {
          setSimLoading(false)
        }
      }
    }

    void loadSimulationConfig()

    return () => {
      cancelled = true
    }
  }, [activeView, authenticated, selectedRole])

  const handleExport = () => {
    apiDownloadHistoriqueCsv(
      historyPeriod === '30d' ? 30 : historyPeriod === '7d' ? 7 : 1,
      historyPeriod === 'custom' ? customStartDate : undefined,
      historyPeriod === 'custom' ? customEndDate : undefined
    )
      .then((blob) => downloadBlob(blob, 'enspd-panels-solar-historique.csv'))
      .catch(() => {})
  }

  const handleExportHistory = () => {
    apiDownloadHistoriqueCsv(historyDays)
      .then((blob) => downloadBlob(blob, `enspd-panels-solar-historique_${historyDays}j.csv`))
      .catch(() => {})
  }

  const handleSaveProfile = () => {
    setProfileMessage('Preferences enregistrees localement sur ce navigateur.')
    setNewPassword('')
  }

  if (!authResolved) {
    return (
      <main className="login-shell">
        <section className="login-card">
          <p>Verification de la session en cours...</p>
        </section>
      </main>
    )
  }

  if (!authenticated) {
    return (
      <LoginPage
        selectedRole={selectedRole}
        email={loginEmail}
        password={loginPassword}
        demoEmail={demoCredentials[selectedRole].email}
        rememberMe={rememberMe}
        loginError={loginError}
        onRoleChange={handleRoleChange}
        setEmail={setLoginEmail}
        setPassword={setLoginPassword}
        setRememberMe={setRememberMe}
        onSubmit={handleLogin}
      />
    )
  }

  return (
    <div className="app-shell">
      <TopBar
        navItems={navItems}
        activeView={activeView}
        selectedRole={selectedRole}
        mobileMenuOpen={mobileMenuOpen}
        alertCount={alerts.length}
        onExport={handleExport}
        setActiveView={setActiveView}
        setMobileMenuOpen={setMobileMenuOpen}
        onLogout={handleLogout}
      />

      <div className="workspace">

        <main className="content">
          {activeView === 'overview' ? (
            <OverviewPage
              latestMeasurement={latestMeasurement}
              realtimeSeries={realtimeSeries}
              alerts={alerts}
              lastUpdated={lastUpdated}
              fullName={fullName}
              email={profileEmail}
              selectedRole={selectedRole}
              emailAlertsEnabled={emailAlertsEnabled}
              smsAlertsEnabled={smsAlertsEnabled}
            />
          ) : null}
          {activeView === 'history' ? (
            <HistoryPage
              historyPeriod={historyPeriod}
              setHistoryPeriod={setHistoryPeriod}
              customStartDate={customStartDate}
              setCustomStartDate={setCustomStartDate}
              customEndDate={customEndDate}
              setCustomEndDate={setCustomEndDate}
              chartData={historyChartData}
              tableRows={historyTableRows}
              totals={historyTotals}
              loading={historyLoading}
              onExportCsv={handleExport}
            />
          ) : null}
          {activeView === 'sensors' ? (
            <SensorsPage sensors={sensorsData} alerts={alertsApi} loading={sensorsLoading} />
          ) : null}
          {activeView === 'settings' ? (
            <SettingsPage
              selectedRole={selectedRole}
              fullName={fullName}
              email={profileEmail}
              newPassword={newPassword}
              language={language}
              emailAlertsEnabled={emailAlertsEnabled}
              smsAlertsEnabled={smsAlertsEnabled}
              simConfig={simConfig}
              loadingSim={simLoading}
              setFullName={setFullName}
              setEmail={setProfileEmail}
              setNewPassword={setNewPassword}
              setLanguage={setLanguage}
              setEmailAlertsEnabled={setEmailAlertsEnabled}
              setSmsAlertsEnabled={setSmsAlertsEnabled}
              profileMessage={profileMessage}
              onSaveProfile={handleSaveProfile}
            />
          ) : null}
        </main>
      </div>

      <footer className="footer">
        <p>(c) 2026 National Higher Polytechnic School of Douala (ENSPD) - Solar Research Lab</p>
        <div>
          <span>Confidentialite</span>
          <span>Conditions</span>
          <span>Documentation API</span>
        </div>
      </footer>
    </div>
  )
}

export default App

function buildHistoryViews(rows: ApiHistoriqueRow[], period: HistoryPeriod) {
  const sorted = [...rows].sort(
    (a, b) => new Date(a.date_mesure).getTime() - new Date(b.date_mesure).getTime(),
  )

  const byLabel = new Map<string, { produced: number; consumed: number }>()
  const deltaHoursByTimestamp = new Map<string, number>()

  let totalProducedKwh = 0
  let totalConsumedKwh = 0
  let totalEfficiency = 0
  let efficiencyCount = 0

  for (let index = 0; index < sorted.length; index += 1) {
    const row = sorted[index]
    const next = sorted[index + 1]
    const currentDate = new Date(row.date_mesure)
    const nextDate = next ? new Date(next.date_mesure) : null
    const deltaHours =
      nextDate && nextDate.getTime() > currentDate.getTime()
        ? (nextDate.getTime() - currentDate.getTime()) / 36e5
        : 5 / 60
    deltaHoursByTimestamp.set(row.date_mesure, deltaHours)

    const producedKwh = (row.energie_wh ?? 0) / 1000
    const consumedKwh = ((row.consommation_estimee_w ?? 0) * deltaHours) / 1000

    totalProducedKwh += producedKwh
    totalConsumedKwh += consumedKwh
    if (row.rendement != null && row.rendement > 0) {
      totalEfficiency += row.rendement
      efficiencyCount += 1
    }

    const label =
      period === 'today'
        ? formatHour(row.date_mesure)
        : period === '7d'
          ? new Intl.DateTimeFormat('fr-FR', { weekday: 'short' }).format(currentDate)
          : new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' }).format(currentDate)

    const existing = byLabel.get(label) ?? { produced: 0, consumed: 0 }
    byLabel.set(label, {
      produced: existing.produced + producedKwh,
      consumed: existing.consumed + consumedKwh,
    })
  }

  const chartData = Array.from(byLabel.entries()).map(([label, value]) => ({
    label,
    produced: Math.round(value.produced * 100) / 100,
    consumed: Math.round(value.consumed * 100) / 100,
  }))

  const tableRows = [...sorted]
    .reverse()
    .slice(0, 24)
    .map((row) => {
      const deltaHours = deltaHoursByTimestamp.get(row.date_mesure) ?? 5 / 60
      return {
        timestamp: row.date_mesure,
        producedKwh: (row.energie_wh ?? 0) / 1000,
        consumedKwh: ((row.consommation_estimee_w ?? 0) * deltaHours) / 1000,
        efficiency: row.rendement ?? 0,
      }
    })

  const averageEfficiency = efficiencyCount > 0 ? totalEfficiency / efficiencyCount : 0

  return { chartData, tableRows, totalProducedKwh, totalConsumedKwh, averageEfficiency }
}
