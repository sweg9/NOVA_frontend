import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { MapView } from '../map/MapView'
import type { Scene, Selection, Stop } from '../map/model'
import { useScene } from '../map/useScene'
import { FOUND_ID, FOUND_ORDER, PHASES, ROUTE, ROUTE_SHARES, SHOWN_CONTROLS, SHOWN_DEVICES, STORY_MS, recognising, storyAt, type Found, type StoryState } from '../live/story'

// "You came home" for the video (src/live/story.ts), laid out like a home app: one status card on
// top, the map, the room's devices as a list with a power button each, and what happened. The map
// starts empty: the switch, the power strips and the light appear as the robot finds them.
// A phone frame at the bottom right shows the robot's videos (public/local/, kept out of git;
// a marked box when a file is missing).

const SCAN_VIDEO = '/local/scan.mp4'
const ROBOT_VIDEO = '/local/robot.mp4'

type IconName = 'switch' | 'power_strip' | 'home' | 'flow'
const ITEM: Record<Found, { name: string; place: string; sub: string; icon: IconName }> = {
  switch: { name: 'Wall switch', place: 'Entry B', sub: 'Entry B · by the door', icon: 'switch' },
  strip1: { name: 'Power strip 1', place: 'Room B', sub: 'Room B · floor, by the bed', icon: 'power_strip' },
  strip2: { name: 'Power strip 2', place: 'Room B', sub: 'Room B · floor, by the bed', icon: 'power_strip' },
  light: { name: 'Ceiling light', place: 'Room B', sub: 'Room B · ceiling', icon: 'home' },
}
const FOUND_PHASE: Record<string, Found> = { find_switch: 'switch', find_strip1: 'strip1', find_strip2: 'strip2', find_light: 'light' }
const SITUATION_FROM = PHASES.findIndex((p) => p.key === 'alert')

export function StoryPage() {
  return <StoryView />
}

/** The flow itself. On Home it starts at once (autoStart) and offers a way back when it is over. */
export function StoryView({ autoStart = false, onExit }: { autoStart?: boolean; onExit?: () => void }) {
  const map = useScene()
  const [t, setT] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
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
    setPaused(false)
    setT(0)
  }
  useEffect(() => {
    if (autoStart) start()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when shown
  }, [])

  const s = t === null ? null : storyAt(t)
  const found = s?.found ?? { switch: false, strip1: false, strip2: false, light: false }
  const key = FOUND_ORDER.map((k) => (found[k] ? 1 : 0)).join('') + (s?.mapped ? 'm' : '')
  // eslint-disable-next-line react-hooks/exhaustive-deps -- rebuilt only when what is found changes
  const scene = useMemo(() => (map.scene ? onlyFound(map.scene, found, !!s?.mapped) : undefined), [map.scene, key])
  const driving = s && (s.phase === 'connect' || s.phase === 'move')
  const route: Stop[] = driving
    ? ROUTE.slice(1).map((at, i, all) => {
        const last = i === all.length - 1
        return { n: last ? 1 : 100 + i, at, key: `r${i}`, via: !last, done: s.travelled >= ROUTE_SHARES[i + 1] }
      })
    : []
  const now = s ? FOUND_PHASE[s.phase] : undefined
  const selection: Selection =
    now && found[now] ? { kind: now === 'light' ? 'device' : 'control', id: FOUND_ID[now] }
      : s && s.index > SITUATION_FROM && !s.closed ? { kind: 'device', id: FOUND_ID.light }
        : null
  const phone = s && (s.scanning ? s.phase !== 'back' : s.phase === 'move' || s.phase === 'press')

  return (
    <section className="story">
      <Status s={s} onStart={start} paused={paused} onPause={() => setPaused((p) => !p)} onExit={onExit} />

      <div className="story-grid">
        <div className="card story-map">
          <div className="story-head">
            <h2>Room B</h2>
            <span className="muted small">{s ? `${FOUND_ORDER.filter((k) => found[k]).length} of 4 found` : 'Not mapped yet'}</span>
          </div>
          {scene ? (
            <MapView scene={scene} robot={s ? s.robotAt : scene.dock} route={route} selection={selection} label="Room B: what the robot found and where it goes" />
          ) : (
            <p className="muted">{map.noMap ? 'The home map is not set up yet.' : 'Loading the map…'}</p>
          )}
        </div>

        <div className="story-side">
          <Counts s={s} />
          <div className="card story-devices">
            <h3 className="story-room">Room B</h3>
            <ul className="story-rows">
              <Row name="Air conditioner" sub="Room B · WIFI" icon="flow" on={!!s?.acOn} />
              {FOUND_ORDER.filter((k) => found[k]).map((k) => (
                <Row key={k} name={ITEM[k].name} sub={ITEM[k].sub} icon={ITEM[k].icon} on={k === 'light' ? !!s?.lightOn : k !== 'switch'} fresh={now === k} power={k !== 'switch'} />
              ))}
              {s?.scanning && FOUND_ORDER.some((k) => !found[k]) && <li className="story-looking muted small">The robot is still looking…</li>}
            </ul>
          </div>
          <Activity s={s} />
        </div>
      </div>

      {phone && <Phone src={s.scanning ? SCAN_VIDEO : ROBOT_VIDEO} />}
      <Toast s={s} />
    </section>
  )
}

function Status({ s, onStart, paused, onPause, onExit }: { s: StoryState | null; onStart: () => void; paused: boolean; onPause: () => void; onExit?: () => void }) {
  const { chip, tone, text, bar } = describe(s)
  return (
    <div className={`card story-status ${tone}`}>
      <div className="story-status-main">
        <span className={`chip ${tone}`}>{chip}</span>
        <p className="story-status-text">{text}</p>
        {bar !== null && (
          <div className="story-bar" role="progressbar" aria-label={chip} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(bar * 100)}>
            <span style={{ width: `${Math.round(bar * 100)}%` }} />
          </div>
        )}
      </div>
      <div className="story-status-actions">
        {(!s || s.closed) && <button type="button" className="primary" onClick={onStart}>{s ? 'Start again' : 'Start'}</button>}
        {s && !s.closed && <button type="button" onClick={onPause}>{paused ? 'Resume' : 'Pause'}</button>}
        {onExit && s?.closed && <button type="button" onClick={onExit}>Back to home</button>}
      </div>
    </div>
  )
}

/** The status card: a label, one plain sentence, and a bar while something takes time. */
function describe(s: StoryState | null): { chip: string; tone: string; text: string; bar: number | null } {
  if (!s) return { chip: 'Ready', tone: '', text: 'Room B is not mapped yet. Start sends the robot in to find the switches, power strips and lights.', bar: null }
  const p = s.progress
  const n = FOUND_ORDER.filter((k) => s.found[k]).length
  const f = FOUND_PHASE[s.phase]
  if (f) {
    const r = recognising(p)
    const what = ITEM[f].name.toLowerCase().replace(/ \d$/, '')
    return { chip: `Mapping ${n}/4`, tone: '', text: s.found[f] ? `Found: ${what} (${ITEM[f].place}). Added to the map.` : r > 0 ? `Recognising a ${what}…` : 'The robot moves to look at the next spot.', bar: r }
  }
  switch (s.phase) {
    case 'enter': return { chip: 'Mapping', tone: '', text: 'The robot enters Room B.', bar: p }
    case 'back': return { chip: 'Mapped', tone: 'ok', text: 'Room B is mapped: 1 switch, 2 power strips, 1 ceiling light. The switch runs the ceiling light. The robot goes back to its dock.', bar: null }
    case 'alert': return { chip: 'Situation', tone: 'bad', text: 'You came home: the front door opened.', bar: null }
    case 'plan': return { chip: 'Situation', tone: 'bad', text: p < 1 ? 'Choosing what to turn on…' : 'Turn on: the air conditioner and the ceiling light.', bar: p }
    case 'wireless': return { chip: 'Situation', tone: 'bad', text: p < 0.5 ? 'Air conditioner: turning on over WIFI…' : 'Air conditioner is on (WIFI). The ceiling light has no wireless control: the robot will press its switch.', bar: p < 0.5 ? p * 2 : null }
    case 'connect': return { chip: 'Robot', tone: 'bad', text: p < 0.4 ? 'Connecting to the robot…' : p < 0.8 ? 'Connected. Checking that nobody is near the arm…' : 'Ready. Route: lobby → Entry B door → switch.', bar: p }
    case 'move': return { chip: 'Robot', tone: 'bad', text: `Going to the switch in Entry B: ${((s.travelled * s.routeCm) / 100).toFixed(1)} of ${(s.routeCm / 100).toFixed(1)} m.`, bar: s.travelled }
    case 'press': return { chip: 'Robot', tone: 'bad', text: p < 0.3 ? 'Safety check: nobody near the arm.' : p < 0.7 ? 'Pressing the switch once.' : 'Camera check: the ceiling light is on.', bar: p }
    default: return { chip: 'Done', tone: 'ok', text: 'The air conditioner and the ceiling light are on. Situation closed.', bar: null }
  }
}

function Counts({ s }: { s: StoryState | null }) {
  const f = s?.found
  const strips = (f?.strip1 ? 1 : 0) + (f?.strip2 ? 1 : 0)
  const tiles = [
    { label: 'Switches found', n: f?.switch ? 1 : 0, all: null },
    { label: 'Lights on', n: s?.lightOn ? 1 : 0, all: f?.light ? 1 : 0 },
    { label: 'Power strips on', n: strips, all: strips },
    { label: 'Air conditioner on', n: s?.acOn ? 1 : 0, all: 1 },
  ]
  return (
    <div className="story-kinds">
      {tiles.map((x) => (
        <div key={x.label} className="card story-kind">
          <span className="story-kind-n"><b>{x.n}</b>{x.all !== null && <span className="muted">/{x.all}</span>}</span>
          <span className="muted small">{x.label}</span>
        </div>
      ))}
    </div>
  )
}

function Row({ name, sub, icon, on, fresh, power = true }: { name: string; sub: string; icon: IconName; on: boolean; fresh?: boolean; power?: boolean }) {
  return (
    <li className={fresh ? 'fresh' : ''}>
      <span className="bubble"><Icon name={icon} size={18} /></span>
      <span className="story-row-text">
        <span>{name}{fresh && <span className="chip mini">New</span>}</span>
        <span className="muted small">{sub}</span>
      </span>
      {power && <span className={`power${on ? ' on' : ''}`} role="img" aria-label={`${name}: ${on ? 'on' : 'off'}`}>⏻</span>}
    </li>
  )
}

/** What happened, newest first, with the time since Start. */
function Activity({ s }: { s: StoryState | null }) {
  if (!s) return null
  const lines: { at: number; text: string }[] = []
  let at = 0
  for (const p of PHASES) {
    if (at > s.t) break
    const end = at + p.ms
    const passed = s.t >= end
    const f = FOUND_PHASE[p.key]
    if (p.key === 'enter') lines.push({ at, text: 'Robot entered Room B to map it' })
    if (f && s.found[f]) lines.push({ at: at + p.ms * 0.85, text: `Found the ${ITEM[f].name.toLowerCase()} (${ITEM[f].place})` })
    if (p.key === 'back' && passed) lines.push({ at: end, text: 'Mapping done, robot back at the dock' })
    if (p.key === 'alert') lines.push({ at, text: 'Situation: you came home' })
    if (p.key === 'wireless' && s.acOn) lines.push({ at: at + p.ms * 0.5, text: 'Air conditioner on (WIFI)' })
    if (p.key === 'connect' && passed) lines.push({ at: end, text: 'Robot connected' })
    if (p.key === 'press' && s.lightOn) lines.push({ at: at + p.ms * 0.7, text: 'Ceiling light on: pressed by the robot, checked by the camera' })
    if (p.key === 'done' && s.closed) lines.push({ at, text: 'Situation closed' })
    at = end
  }
  const fmt = (ms: number) => `0:${String(Math.floor(ms / 1000)).padStart(2, '0')}`
  return (
    <div className="card story-activity">
      <h3 className="story-room">What happened</h3>
      <ol>
        {lines.reverse().slice(0, 6).map((l) => (
          <li key={l.text}><span className="muted small">{fmt(l.at)}</span><span>{l.text}</span></li>
        ))}
      </ol>
    </div>
  )
}

function Phone({ src }: { src: string }) {
  const [missing, setMissing] = useState<string | null>(null)
  return (
    <aside className="story-phone" aria-label="Robot video">
      <div className="story-phone-screen">
        {missing === src ? (
          <div className="story-phone-box">Robot video<br /><span className="small">public{src}</span></div>
        ) : (
          <video key={src} src={src} autoPlay muted playsInline onError={() => setMissing(src)} />
        )}
      </div>
    </aside>
  )
}

/** One line at the bottom when something changes. */
function Toast({ s }: { s: StoryState | null }) {
  if (!s) return null
  const f = FOUND_PHASE[s.phase]
  const msg =
    f && s.found[f] ? `${ITEM[f].name} found and added to the map`
      : s.phase === 'back' && s.progress < 0.4 ? 'Room B mapped: 4 items'
        : s.phase === 'wireless' && s.acOn ? 'Air conditioner turned on'
          : s.phase === 'move' && s.progress < 0.2 ? 'Robot connected'
            : s.phase === 'press' && s.lightOn ? 'Ceiling light turned on'
              : s.closed ? 'Situation closed'
                : null
  return msg ? <div className="story-toast" role="status">{msg}</div> : null
}

/** The scene with only what the robot has found so far; the switch–light link once it is mapped. */
function onlyFound(scene: Scene, found: Record<Found, boolean>, mapped: boolean): Scene {
  const ids = new Set(FOUND_ORDER.filter((k) => found[k]).map((k) => FOUND_ID[k]))
  const controls = scene.controls.filter((c) => SHOWN_CONTROLS.includes(c.id) && ids.has(c.id))
  const devices = scene.devices.filter((d) => SHOWN_DEVICES.includes(d.id) && ids.has(d.id))
  const links = mapped ? scene.links.filter((l) => ids.has(l.control) && ids.has(l.device)) : []
  return { ...scene, controls, devices, links }
}
