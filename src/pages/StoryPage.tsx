import { useEffect, useMemo, useRef, useState } from 'react'
import { MapView } from '../map/MapView'
import type { Scene, Stop } from '../map/model'
import { useScene } from '../map/useScene'
import { PHASES, ROUTE, ROUTE_SHARES, SHOWN_CONTROLS, SHOWN_DEVICES, STORY_MS, SUBSTEPS, storyAt, type PhaseKey, type StoryState } from '../live/story'

// "You came home", played as a fixed timeline for the video (src/live/story.ts). The map, the
// switches, lights and power strips are the scan's positions; the steps and timings are fixed.
// Layout for editing: the dashboard large, a phone frame at the bottom right for the robot video
// (public/local/robot.mp4, kept out of git; a marked box when it is missing).

const VIDEO = '/local/robot.mp4'
const LIGHT = 'dev-ceiling-b'

export function StoryPage() {
  return <StoryView />
}

/** The flow itself. On Home it starts at once (autoStart) and offers a way back when it is over. */
export function StoryView({ autoStart = false, onExit }: { autoStart?: boolean; onExit?: () => void }) {
  const map = useScene()
  const scene = useMemo(() => (map.scene ? onlyShown(map.scene) : undefined), [map.scene])
  const [t, setT] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
  const [clock, setClock] = useState('')
  const base = useRef(0)

  useEffect(() => {
    if (t === null || paused) return
    base.current = performance.now() - t
    let raf = 0
    const tick = () => {
      const now = performance.now() - base.current
      setT(Math.min(now, STORY_MS))
      if (now < STORY_MS) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only on start/pause
  }, [paused, t === null])

  const start = () => {
    setClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
    setPaused(false)
    setT(0)
  }
  useEffect(() => {
    if (autoStart) start()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when shown
  }, [])
  const s = t === null ? null : storyAt(t)
  const showRoute = s && s.index >= 3 && !s.closed
  // The turns still ahead of the robot, then Switch 1: the line follows the walls, not a straight cut.
  const route: Stop[] = showRoute
    ? ROUTE.slice(1).map((at, i, all) => {
        const last = i === all.length - 1
        return { n: last ? 1 : 100 + i, at, key: `r${i}`, via: !last, done: s.travelled >= ROUTE_SHARES[i + 1] }
      })
    : []

  return (
    <section className="story">
      {s && (
        <div className={`story-alert${s.closed ? ' closed' : ''}`} role="status">
          <span className="story-dot" aria-hidden="true" />
          <strong>{s.closed ? 'Situation closed' : 'Situation'}</strong>
          <span>You came home · door sensor · {clock}</span>
          <span className="mono story-t">{(s.t / 1000).toFixed(1)} s</span>
        </div>
      )}

      <div className="story-grid">
        <div className="card story-map">
          <div className="card-head">
            <h2 className="eyebrow">Home map</h2>
            <span className="muted small">Room B as scanned: its switch, power strips and ceiling light</span>
          </div>
          {scene ? (
            <MapView
              scene={scene}
              robot={s ? s.robotAt : scene.dock}
              route={route}
              selection={s && s.index >= 2 && !s.closed ? { kind: 'device', id: LIGHT } : null}
              label="The robot's route to Switch 1"
            />
          ) : (
            <p className="muted">{map.noMap ? 'The home map is not set up yet.' : 'Loading the map…'}</p>
          )}
          <Legend />
        </div>

        <div className="story-side">
          <div className="card story-steps">
            <div className="story-actions">
              {(!s || s.closed) && <button type="button" className="primary" onClick={start}>{s ? 'Start again' : 'Start'}</button>}
              {s && !s.closed && <button type="button" onClick={() => setPaused((p) => !p)}>{paused ? 'Resume' : 'Pause'}</button>}
              {onExit && s?.closed && <button type="button" onClick={onExit}>Back to home</button>}
            </div>
            <ol className="story-list">
              {PHASES.map((p, i) => {
                const state = !s ? 'todo' : i < s.index || (s.closed && i === s.index) ? 'done' : i === s.index ? 'now' : 'todo'
                return (
                  <li key={p.key} className={state} aria-current={state === 'now' ? 'step' : undefined}>
                    <span className="story-n mono" aria-hidden="true">{state === 'done' ? '✓' : i + 1}</span>
                    <div className="story-body">
                      <strong>{p.title}</strong>
                      {s && (state === 'now' || (state === 'done' && keep(p.key))) && <Detail k={p.key} s={s} now={state === 'now'} />}
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>
          <Devices s={s} />
        </div>
      </div>

      {s?.phoneVisible && <Phone />}
      <Toast s={s} />
    </section>
  )
}

/** Finished steps whose result stays on screen. */
const keep = (k: PhaseKey) => k === 'plan' || k === 'wireless' || k === 'robot'

function Bar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(value * 100)
  return (
    <div className="story-bar">
      <div className="track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <span className="mono small">{pct}%</span>
    </div>
  )
}

function Substeps({ k, progress }: { k: PhaseKey; progress: number }) {
  const list = SUBSTEPS[k] ?? []
  return (
    <ul className="story-sub">
      {list.map((x, i) => {
        const done = progress >= (i + 1) / list.length
        const now = !done && progress >= i / list.length
        return <li key={x} className={done ? 'done' : now ? 'now' : ''}><span className="mono" aria-hidden="true">{done ? '✓' : now ? '›' : '·'}</span>{x}</li>
      })}
    </ul>
  )
}

function Detail({ k, s, now }: { k: PhaseKey; s: StoryState; now: boolean }) {
  const p = now ? s.progress : 1
  switch (k) {
    case 'alert':
      return <p className="muted small">The front door opened and a resident was seen in Entry B.</p>
    case 'plan':
      return (
        <>
          {now && <Bar value={p} label="Planning" />}
          {now && <Substeps k="plan" progress={p} />}
          {p >= 1 && (
            <ul className="story-targets">
              <li><b>Air conditioner</b> → on <span className="muted">· Room B</span></li>
              <li><b>Ceiling light</b> → on <span className="muted">· Room B</span></li>
            </ul>
          )}
        </>
      )
    case 'wireless':
      return (
        <table className="story-table">
          <tbody>
            <tr>
              <td>Air conditioner</td>
              <td className="mono">WIFI</td>
              <td>{p < 0.6 ? <Bar value={p / 0.6} label="Air conditioner over WIFI" /> : <span className="tag ok">On · confirmed by the device</span>}</td>
            </tr>
            <tr>
              <td>Ceiling light</td>
              <td className="mono">none</td>
              <td>{p < 0.35 ? <span className="muted small">Looking for a channel…</span> : <span className="tag warn">By hand: press Switch 1</span>}</td>
            </tr>
          </tbody>
        </table>
      )
    case 'robot':
      return (
        <dl className="story-facts">
          <dt>Robot</dt><dd>NOVA hand · linear actuators · free</dd>
          <dt>From</dt><dd className="mono">Dock, Lobby (350, 440)</dd>
          <dt>To</dt><dd className="mono">Switch 1, Entry B ({ROUTE[ROUTE.length - 1].x}, {ROUTE[ROUTE.length - 1].y})</dd>
          <dt>Route</dt><dd className="mono">Lobby → Entry B door → Switch 1 · {(s.routeCm / 100).toFixed(2)} m</dd>
          <dt>Action</dt><dd>Press the wall switch once (turns it on)</dd>
        </dl>
      )
    case 'connect':
      return (
        <>
          <Bar value={p} label="Connecting to the robot" />
          <Substeps k="connect" progress={p} />
        </>
      )
    case 'move':
      return (
        <>
          <Bar value={s.travelled} label="Distance driven" />
          <p className="mono small muted">{((s.travelled * s.routeCm) / 100).toFixed(2)} / {(s.routeCm / 100).toFixed(2)} m · at ({s.robotAt.x}, {s.robotAt.y})</p>
        </>
      )
    case 'press':
      return (
        <>
          <Bar value={p} label="Press steps" />
          <Substeps k="press" progress={p} />
        </>
      )
    case 'done':
      return <p className="ok small">Both devices are on: the air conditioner over WIFI, the ceiling light by the robot. Nothing left to do.</p>
  }
}

type Row = { name: string; kind: string; on: (s: StoryState | null) => boolean }
const ROOMS: { room: string; rows: Row[] }[] = [
  { room: 'Room B', rows: [
    { name: 'Ceiling light', kind: 'Light', on: (s) => !!s?.lightOn },
    { name: 'Air conditioner', kind: 'Air conditioner', on: (s) => !!s?.acOn },
    { name: 'Power strip 1', kind: 'Power strip', on: () => true },
    { name: 'Power strip 2', kind: 'Power strip', on: () => true },
  ] },
]

/** Devices by room, each with its on/off state, and how many of each kind are on. */
function Devices({ s }: { s: StoryState | null }) {
  const all = ROOMS.flatMap((r) => r.rows)
  const kinds = ['Light', 'Air conditioner', 'Power strip']
  return (
    <div className="card story-devices">
      <div className="story-kinds">
        {kinds.map((k) => {
          const rows = all.filter((r) => r.kind === k)
          return (
            <div key={k} className="story-kind">
              <span className="muted small">{k === 'Light' ? 'Lights' : k === 'Power strip' ? 'Power strips' : k}</span>
              <span className="mono"><b>{rows.filter((r) => r.on(s)).length}</b>/{rows.length} on</span>
            </div>
          )
        })}
      </div>
      {ROOMS.map((r) => (
        <div key={r.room}>
          <h3 className="story-room">{r.room}</h3>
          <ul className="story-rows">
            {r.rows.map((d) => {
              const on = d.on(s)
              return (
                <li key={d.name}>
                  <span>{d.name}</span>
                  <span className={`power${on ? ' on' : ''}`} role="img" aria-label={`${d.name}: ${on ? 'on' : 'off'}`}>⏻</span>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </div>
  )
}

function Legend() {
  return (
    <ul className="story-legend small muted">
      <li><i className="lg-switch" />Wall switch</li>
      <li><i className="lg-light" />Ceiling light</li>
      <li><i className="lg-strip" />Power strip</li>
      <li><i className="lg-robot" />Robot</li>
    </ul>
  )
}

function Phone() {
  const [missing, setMissing] = useState(false)
  return (
    <aside className="story-phone" aria-label="Robot video">
      <div className="story-phone-screen">
        {missing ? (
          <div className="story-phone-box">Robot video<br /><span className="small">public/local/robot.mp4</span></div>
        ) : (
          <video src={VIDEO} autoPlay muted playsInline onError={() => setMissing(true)} />
        )}
      </div>
    </aside>
  )
}

/** One line at the bottom when something changes, in the words of what really happened. */
function Toast({ s }: { s: StoryState | null }) {
  if (!s) return null
  const msg =
    s.closed ? 'Situation closed: both devices are on.'
      : s.lightOn ? 'Ceiling light (Room B): on · pressed by the robot · camera confirmed'
        : s.phase === 'move' && s.progress < 0.25 ? 'Robot connected · driving to Switch 1'
          : s.acOn && (s.phase === 'wireless' || s.phase === 'robot') ? 'Air conditioner (Room B): on over WIFI'
            : null
  return msg ? <div className="story-toast" role="status">{msg}</div> : null
}

/** The scene with only what was scanned and mapped for the video (Room B). */
function onlyShown(scene: Scene): Scene {
  const controls = scene.controls.filter((c) => SHOWN_CONTROLS.includes(c.id))
  const devices = scene.devices.filter((d) => SHOWN_DEVICES.includes(d.id))
  const links = scene.links.filter((l) => SHOWN_CONTROLS.includes(l.control) && SHOWN_DEVICES.includes(l.device))
  return { ...scene, controls, devices, links }
}
