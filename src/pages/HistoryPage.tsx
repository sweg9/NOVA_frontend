import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { api, unwrap, type Device } from '../api/client'
import { RUNS_LIMIT, useRuns } from '../live/runs'
import { failureReasons, frequentDevices, successRates, verifiedShare, type Ranked } from './stats'

// FR-12, C-07: every run in plain language, and simple stats computed from the same list. The
// spec has no stats route yet, so the stats cover the newest RUNS_LIMIT runs and say so
// (docs/proposed-api.md: GET /stats would let the hub count every run).

export function HistoryPage() {
  const runs = useRuns()
  const devices = useQuery({ queryKey: ['devices'], queryFn: () => unwrap(api.GET('/devices')) })
  const mappings = useQuery({ queryKey: ['mappings'], queryFn: () => unwrap(api.GET('/mappings')) })

  if (runs.isPending) return <p>Loading…</p>
  if (runs.isError) return <p className="error">Could not load runs: {runs.error.message}</p>

  const names = new Map((devices.data ?? []).map((d: Device) => [d.device_id, d.name]))
  const rates = successRates(runs.data)
  const verified = mappings.data ? verifiedShare(mappings.data) : null

  return (
    <section className="activity">
      <div className="sec-head"><h2>Overview</h2></div>
      <div className="stat-row">
        <Stat label="Wireless success" value={pct(rates.wireless)} />
        <Stat label="Press success" value={pct(rates.arm)} />
        <Stat label="Mappings verified" value={pct(verified)} />
        <Stat label="Runs" value={String(runs.data.length)} />
      </div>
      <p className="muted small" aria-label="Stats scope">
        {runs.data.length >= RUNS_LIMIT ? `From the newest ${RUNS_LIMIT} runs.` : `From all ${runs.data.length} runs so far.`}
      </p>
      <div className="sec-head"><h2>Patterns</h2></div>
      <div className="rank-row">
        <RankList title="Why runs did not succeed" items={failureReasons(runs.data)} empty="Every run succeeded." label={reasonLabel} />
        <RankList
          title="Most used devices"
          items={frequentDevices(runs.data).map((r) => ({ ...r, key: names.get(r.key) ?? r.key }))}
          empty="No runs yet."
        />
      </div>
      <div className="sec-head"><h2>Runs</h2><span>{`${runs.data.length} in total`}</span></div>
      {/* One short row per run: result, device and time. The sentence and the details open on
          the run's own page (C-07: every run still has its plain-language explanation there). */}
      <ul className="runs">
        {runs.data.map((r) => (
          <li key={r.run_id} id={`run-${r.run_id}`} className={`run ${r.result}`}>
            <Link to={`/history/${encodeURIComponent(r.run_id)}`} className="run-row" aria-label={`${r.result}: ${deviceName(names, r.device_id)}, ${when(r.started_at)}`}>
              <span className={`badge run-${r.result}`}>{r.result}</span>
              <span className="run-device">{deviceName(names, r.device_id)}</span>
              <span className="when">{when(r.started_at)}</span>
              <Icon name="chevron" size={18} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}

function RankList({ title, items, empty, label }: { title: string; items: Ranked[]; empty: string; label?: (key: string) => string }) {
  const max = Math.max(1, ...items.map((i) => i.count))
  return (
    <div className="rank" aria-label={title}>
      <h2>{title}</h2>
      {items.length === 0 && <p className="muted">{empty}</p>}
      <ol>
        {items.slice(0, 5).map((i) => (
          <li key={i.key}>
            <span className="rank-key">{label ? label(i.key) : i.key}</span>
            <span className="rank-bar" style={{ width: `${(i.count / max) * 100}%` }} />
            <span className="rank-count">{i.count}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)}%`)

const deviceName = (names: Map<string, string>, id?: string) => (id ? names.get(id) ?? id : 'No device')

/** Date and time, short: 11/30 14:29. */
function when(iso: string) {
  const d = new Date(iso)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}/${d.getDate()} ${two(d.getHours())}:${two(d.getMinutes())}`
}

const TRIGGER: Record<string, string> = { sensor: 'A sensor', time: 'A set time', routine: 'A routine' }

/** One run: what happened in a sentence, then the facts (FR-12, C-07). */
export function RunPage() {
  const { runId = '' } = useParams()
  const runs = useRuns()
  const devices = useQuery({ queryKey: ['devices'], queryFn: () => unwrap(api.GET('/devices')) })
  if (runs.isPending) return <p>Loading…</p>
  if (runs.isError) return <p className="error">Could not load runs: {runs.error.message}</p>
  const r = runs.byId.get(runId)
  if (!r) return <p className="muted">This run is not in the latest runs. <Link to="/history">Back to Activity</Link></p>
  const names = new Map((devices.data ?? []).map((d: Device) => [d.device_id, d.name]))
  const rows: [string, React.ReactNode][] = [
    ['Device', deviceName(names, r.device_id)],
    ['Channel', r.channel ?? '—'],
    ['Started by', TRIGGER[r.trigger] ?? r.trigger],
    ...(r.intent ? [['What it was for', r.intent] as [string, React.ReactNode]] : []),
    ...(r.reason ? [['Reason', r.reason] as [string, React.ReactNode]] : []),
    ...(typeof r.confidence === 'number' ? [['Confidence', `${Math.round(r.confidence * 100)}%`] as [string, React.ReactNode]] : []),
    ['Time', new Date(r.started_at).toLocaleString()],
  ]
  return (
    <section className="run-page">
      <Link to="/history" className="run-back"><Icon name="chevron" size={18} />Activity</Link>
      <span className={`badge run-${r.result}`}>{r.result}</span>
      <h2 className="run-title">{deviceName(names, r.device_id)}</h2>
      <p className="run-sentence">{r.explanation ?? r.intent ?? r.run_id}</p>
      {r.resolution?.choice === 'leave' && <p className="run-note">You left it.</p>}
      {r.resolution?.choice === 'retry' && r.resolution.retry_run_id && (
        <Link className="run-note" to={`/history/${encodeURIComponent(r.resolution.retry_run_id)}`}>You tried again: see the new run</Link>
      )}
      {r.retry_of && <Link className="run-note" to={`/history/${encodeURIComponent(r.retry_of)}`}>A new try of an earlier run: see it</Link>}
      <dl className="run-facts">
        {rows.map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
    </section>
  )
}

// The reasons in plain words, not codes (a cancel reason, or the result and the channel).
const RESULT_WORD: Record<string, string> = { failure: 'Did not work', unsure: 'Could not tell', cancelled: 'Cancelled' }
const CHANNEL_WORD: Record<string, string> = { WIFI: 'Wi-Fi', IR: 'IR', BT: 'Bluetooth', ARM: 'press' }
const REASON_WORD: Record<string, string> = { person_in_work_area: 'Someone in the work area', obstacle: 'Something in the way', emergency_stop: 'Emergency stop' }
export function reasonLabel(key: string) {
  const m = key.match(/^(failure|unsure|cancelled)(?: · (\w+))?$/)
  if (m) return m[2] ? `${RESULT_WORD[m[1]]} (${CHANNEL_WORD[m[2]] ?? m[2]})` : RESULT_WORD[m[1]]
  if (REASON_WORD[key]) return REASON_WORD[key]
  const words = key.replace(/_/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}
