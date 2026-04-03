import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  CircleDot,
  LayoutDashboard,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react'
import { mlHealth, predictMatch } from './api'
import { TEAMS, VENUES } from './iplData'

function App() {
  const [team1, setTeam1] = useState(TEAMS[0])
  const [team2, setTeam2] = useState(TEAMS[1])
  const [venue, setVenue] = useState(VENUES[0])
  const [tossWinner, setTossWinner] = useState(TEAMS[0])
  const [tossDecision, setTossDecision] = useState('field')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const [backend, setBackend] = useState({ api: null, ml: null })

  const chartData = useMemo(() => {
    if (!result) return []
    const short = (s) => (s.length > 20 ? `${s.slice(0, 18)}…` : s)
    return [
      { label: short(team1), p: result.win_probability_team1 * 100 },
      { label: short(team2), p: result.win_probability_team2 * 100 },
    ]
  }, [result, team1, team2])

  const refreshHealth = useCallback(async () => {
    try {
      const r = await fetch('/api/health')
      const apiOk = r.ok
      let ml = null
      try {
        ml = await mlHealth()
      } catch {
        ml = { ok: false }
      }
      setBackend({ api: apiOk, ml: ml && typeof ml.ok === 'boolean' ? ml : { ok: false } })
    } catch {
      setBackend({ api: false, ml: null })
    }
  }, [])

  useEffect(() => {
    refreshHealth()
  }, [refreshHealth])

  useEffect(() => {
    setTossWinner(team1)
  }, [team1])

  async function onPredict(e) {
    e.preventDefault()
    if (team1 === team2) {
      setError('Pick two different teams.')
      return
    }
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const data = await predictMatch({
        team1,
        team2,
        venue,
        toss_winner: tossWinner,
        toss_decision: tossDecision,
      })
      setResult(data)
    } catch (err) {
      setError(err.message || 'Prediction failed. Is the API & ML service running?')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="relative border-b border-amber-500/20 bg-[#0a1628]/90 backdrop-blur-md sticky top-0 z-20 ipl-stripe">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 shadow-lg shadow-orange-500/25">
              <Trophy className="h-6 w-6 text-[#0a1628]" aria-hidden />
            </div>
            <div className="text-left">
              <h1
                className="font-[family-name:var(--font-display)] text-3xl tracking-[0.08em] text-amber-400 sm:text-4xl"
                style={{ fontFamily: '"Bebas Neue", sans-serif' }}
              >
                IPL PREDICT
              </h1>
              <p className="text-xs text-slate-400 sm:text-sm">Match outcome · Win probabilities · Analytics</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill ok={backend.api} label="API" />
            <StatusPill
              ok={backend.ml?.ok}
              label="ML"
              detail={
                backend.ml == null
                  ? '…'
                  : backend.ml.ok === false
                    ? 'offline'
                    : backend.ml.model_loaded
                      ? 'model'
                      : 'demo'
              }
            />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8">
        <section className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-[#132238]/80 p-5 shadow-xl backdrop-blur-sm">
            <div className="mb-4 flex items-center gap-2 text-amber-400">
              <LayoutDashboard className="h-5 w-5" />
              <h2 className="text-lg font-semibold text-white">Match setup</h2>
            </div>
            <form onSubmit={onPredict} className="flex flex-col gap-4">
              <Field label="Team 1">
                <select
                  value={team1}
                  onChange={(e) => setTeam1(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0a1628] px-3 py-2.5 text-sm text-slate-100 outline-none ring-amber-500/30 focus:ring-2"
                >
                  {TEAMS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Team 2">
                <select
                  value={team2}
                  onChange={(e) => setTeam2(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0a1628] px-3 py-2.5 text-sm text-slate-100 outline-none ring-amber-500/30 focus:ring-2"
                >
                  {TEAMS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Venue">
                <select
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0a1628] px-3 py-2.5 text-sm text-slate-100 outline-none ring-amber-500/30 focus:ring-2"
                >
                  {VENUES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Toss winner">
                  <select
                    value={tossWinner}
                    onChange={(e) => setTossWinner(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0a1628] px-3 py-2.5 text-sm text-slate-100 outline-none ring-amber-500/30 focus:ring-2"
                  >
                    <option value={team1}>{team1}</option>
                    <option value={team2}>{team2}</option>
                  </select>
                </Field>
                <Field label="Toss decision">
                  <select
                    value={tossDecision}
                    onChange={(e) => setTossDecision(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#0a1628] px-3 py-2.5 text-sm text-slate-100 outline-none ring-amber-500/30 focus:ring-2"
                  >
                    <option value="bat">Bat</option>
                    <option value="field">Field</option>
                  </select>
                </Field>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="group mt-2 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-3.5 text-sm font-bold uppercase tracking-wider text-[#0a1628] shadow-lg shadow-orange-500/30 transition hover:brightness-110 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Activity className="h-5 w-5 animate-spin" />
                    Predicting…
                  </>
                ) : (
                  <>
                    <Sparkles className="h-5 w-5" />
                    Run prediction
                  </>
                )}
              </button>
              {error && (
                <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200" role="alert">
                  {error}
                </p>
              )}
            </form>
          </div>

          <div className="lg:col-span-3 flex flex-col gap-6">
            <div className="rounded-2xl border border-emerald-500/20 bg-[#132238]/80 p-5 shadow-xl backdrop-blur-sm">
              <div className="mb-4 flex items-center gap-2 text-emerald-400">
                <Zap className="h-5 w-5" />
                <h2 className="text-lg font-semibold text-white">Win probability</h2>
              </div>
              {!result && !loading && (
                <div className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-[#0a1628]/50 p-8 text-center text-slate-500">
                  <CircleDot className="h-10 w-10 opacity-40" />
                  <p className="text-sm">Configure teams and run a prediction to see live probabilities.</p>
                </div>
              )}
              {loading && (
                <div className="flex min-h-[220px] items-center justify-center text-amber-400/80">
                  <Activity className="h-10 w-10 animate-spin" />
                </div>
              )}
              {result && !loading && (
                <>
                  <div className="mb-6 rounded-xl bg-gradient-to-r from-amber-500/10 to-orange-500/10 p-4 ring-1 ring-amber-500/20">
                    <p className="text-xs uppercase tracking-widest text-amber-400/90">Predicted winner</p>
                    <p className="mt-1 font-[family-name:var(--font-display)] text-3xl text-white sm:text-4xl" style={{ fontFamily: '"Bebas Neue", sans-serif' }}>
                      {result.predicted_winner}
                    </p>
                    <p className="mt-2 text-xs text-slate-400">
                      Model: <span className="text-emerald-400">{result.model_version}</span>
                    </p>
                  </div>
                  <div className="h-56 w-full min-w-0 sm:h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                        <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} />
                        <YAxis
                          domain={[0, 100]}
                          tickFormatter={(v) => `${v}%`}
                          tick={{ fill: '#94a3b8', fontSize: 11 }}
                          axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                        />
                        <Tooltip
                          contentStyle={{
                            background: '#132238',
                            border: '1px solid rgba(245,197,24,0.3)',
                            borderRadius: '12px',
                          }}
                          labelStyle={{ color: '#e2e8f0' }}
                          formatter={(value) => [`${Number(value).toFixed(1)}%`, 'Win chance']}
                        />
                        <Bar dataKey="p" radius={[8, 8, 0, 0]} maxBarSize={72}>
                          {chartData.map((_, i) => (
                            <Cell key={i} fill={i === 0 ? '#f5c518' : '#ff6b00'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 text-center text-sm">
                    <div className="rounded-lg bg-[#0a1628]/80 py-3 ring-1 ring-amber-500/20">
                      <div className="text-xs text-slate-500">{team1}</div>
                      <div className="text-xl font-bold text-amber-400">{(result.win_probability_team1 * 100).toFixed(1)}%</div>
                    </div>
                    <div className="rounded-lg bg-[#0a1628]/80 py-3 ring-1 ring-orange-500/20">
                      <div className="text-xs text-slate-500">{team2}</div>
                      <div className="text-xl font-bold text-orange-400">{(result.win_probability_team2 * 100).toFixed(1)}%</div>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#132238]/60 p-5">
              <h3 className="mb-2 text-sm font-semibold text-slate-300">Stack</h3>
              <ul className="grid gap-2 text-sm text-slate-400 sm:grid-cols-2">
                <li>• MERN + Python (Random Forest)</li>
                <li>• Train on your CSV, then reload ML service</li>
                <li>• REST: Node proxies to FastAPI</li>
                <li>• Responsive layout — mobile & desktop</li>
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#0a1628]/95 py-6 text-center text-xs text-slate-500">
        IPL-themed analytics UI · For learning and demos · Not affiliated with BCCI/IPL
      </footer>
    </div>
  )
}

function Field({ label, children }) {
  return (
    <label className="flex flex-col gap-1.5 text-left">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</span>
      {children}
    </label>
  )
}

function StatusPill({ ok, label, detail }) {
  const active = ok === true
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ring-1 ${
        active ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/40' : 'bg-red-500/10 text-red-300 ring-red-500/30'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-emerald-400' : 'bg-red-400'}`} />
      {label}
      {detail && <span className="text-slate-500">({detail})</span>}
    </span>
  )
}

export default App
