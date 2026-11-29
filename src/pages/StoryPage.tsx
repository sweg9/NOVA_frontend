import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { MapView } from '../map/MapView'
import type { Scene, Selection, Stop } from '../map/model'
import { useScene } from '../map/useScene'
import { AIRCON_ID, FOUND_ID, FOUND_ORDER, PHASES, ROUTE, ROUTE_SHARES, SHOWN_CONTROLS, SHOWN_DEVICES, STORY_MS, MAPPING_MS, MAPPED_AT, SAMPLE_MS, recognising, storyAt, visited, type Found, type StoryState } from '../live/story'

// "You came home" for the video (src/live/story.ts), laid out like a home app: one status card on
// top, the map, the room's devices as a list with a power button each, and what happened. The map
// starts empty: the switch, the power strips and the light appear as the robot finds them.
// The robot's own view is put beside the dashboard in the video edit, not on this page.

type IconName = 'switch' | 'power_strip' | 'home' | 'flow'
const ITEM: Record<Found, { name: string; place: string; sub: string; icon: IconName }> = {
  switch: { name: 'Wall switch', place: 'Entry B', sub: 'Entry B · by the door', icon: 'switch' },
  strip1: { name: 'Power strip 1', place: 'Room B', sub: 'Room B · floor, by the bed', icon: 'power_strip' },
  strip2: { name: 'Power strip 2', place: 'Room B', sub: 'Room B · floor, by the bed', icon: 'power_strip' },
  light: { name: 'Ceiling light', place: 'Room B', sub: 'Room B · ceiling', icon: 'home' },
}
const FOUND_PHASE: Record<string, Found> = { find_switch: 'switch', find_strip1: 'strip1', find_strip2: 'strip2', find_light: 'light' }
const SITUATION_FROM = PHASES.findIndex((p) => p.key === 'alert')

/** Window event that (re)starts the flow: sent by a click on the Home title. */
export const START_FLOW = 'nova:start-flow'

export function StoryPage() {
  return <StoryView autoStart />
}

/** The flow itself, started at once when autoStart. No visible controls (it is started from the
 * Home title); the P key pauses and resumes it, for the take. */
export function StoryView({ autoStart = false }: { autoStart?: boolean }) {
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
  const acSeen = !!s && s.index >= PHASES.findIndex((p) => p.key === 'look') // in view at 19.5 s of the video
  const key = FOUND_ORDER.map((k) => (found[k] ? 1 : 0)).join('') + (s?.mapped ? 'm' : '') + (acSeen ? 'a' : '')
  // The map is drawn as the robot sees it: blank at Start, then the floor, walls and furniture near
  // each place it has been; when the mapping is done, all of it. Rebuilt every SAMPLE_MS, not
  // every frame.
  const seen = t === null ? -1 : Math.floor(Math.min(t, MAPPING_MS) / SAMPLE_MS)
  const done = t !== null && t >= MAPPED_AT
  // eslint-disable-next-line react-hooks/exhaustive-deps -- rebuilt only when what is seen or found changes
  const scene = useMemo(() => {
    if (!map.scene) return undefined
    // Once the mapping is done, the whole map shows: a finished map is complete.
    const base = t === null || done ? map.scene : reveal(map.scene, visited(seen * SAMPLE_MS))
    return onlyFound(base, found, !!s?.mapped, t === null || acSeen)
  }, [map.scene, key, seen, done, t === null])
  // The same, for the map team's model: a part shows once the robot has been near it.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- rebuilt only when what is seen changes
  const revealPart = useMemo(() => (t === null || done || !map.scene ? undefined : seenPart(map.scene, visited(seen * SAMPLE_MS))), [map.scene, seen, done, t === null])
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
      : s && (s.phase === 'look' || s.phase === 'wireless') ? { kind: 'device', id: AIRCON_ID }
      : s && s.index > SITUATION_FROM && !s.closed ? { kind: 'device', id: FOUND_ID.light }
        : null

  const items = entries(s)
  const auto: Kind = now === 'switch' ? 'switch' : now === 'strip1' || now === 'strip2' ? 'strip' : now === 'light' ? 'light' : s?.phase === 'wireless' ? 'ac' : 'light'
  const [picked, setPicked] = useState<Kind | null>(null)
  const tab = picked ?? auto
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'p' || e.key === 'P') setPaused((x) => !x)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  return (
    <section className="story app">
      <div className="app-grid">
        <div className="app-col">
          <Hero s={s} />
          <Status s={s} />

          <div className="app-section">
            <div className="app-section-head"><span>Favourites</span></div>
            <div className="app-tiles">
              <div className="app-tile fav">
                <span className="app-tile-top"><span className="app-icon"><Icon name="home" size={22} /></span><Power on={!!s?.lightOn} name="Ceiling light" /></span>
                <span className="muted small">Room B</span>
                <strong>Ceiling light</strong>
              </div>
            </div>
          </div>

          <div className="app-section">
            <div className="app-section-head"><span>Controls</span><span className="app-tabs-mini"><b>By device</b></span></div>
            <div className="app-tiles scroll">
              {KINDS.map((k) => {
                const list = items.filter((i) => i.kind === k.key)
                return (
                  <button key={k.key} type="button" className={`app-tile${tab === k.key ? ' on' : ''}`} onClick={() => setPicked(k.key)}>
                    <span className="app-tile-top">
                      <span className="app-icon"><Icon name={k.icon} size={22} /></span>
                      <span className="app-count"><b>{k.key === 'switch' ? list.length : list.filter((i) => i.on).length}</b>{k.key !== 'switch' && <span>/{list.length}</span>}</span>
                    </span>
                    <strong>{k.label}</strong>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="app-control card">
            <div className="app-cat" role="tablist" aria-label="Device kinds">
              {KINDS.map((k) => (
                <button key={k.key} type="button" role="tab" aria-selected={tab === k.key} onClick={() => setPicked(k.key)}>{k.label}</button>
              ))}
            </div>
            <h3 className="app-cat-title">{KINDS.find((k) => k.key === tab)?.label}</h3>
            <p className="app-room">Room B</p>
            <ul className="app-rows">
              {items.filter((i) => i.kind === tab).map((i) => (
                <li key={i.name} className={i.fresh ? 'fresh' : ''}>
                  <span className="app-row-text"><span>{i.name}{i.fresh && <span className="chip mini">New</span>}</span><span className="muted small">{i.sub}</span></span>
                  {i.power ? <Power on={i.on} name={i.name} /> : <span className="muted small">Mapped</span>}
                </li>
              ))}
              {items.filter((i) => i.kind === tab).length === 0 && <li className="app-empty muted small">{s?.scanning ? 'The robot is still looking…' : 'Not mapped yet'}</li>}
            </ul>
          </div>
        </div>

        <div className="app-side">
          <div className="card story-map">
            <div className="story-head">
              <h2>Room B</h2>
              <span className="muted small">{s ? `${FOUND_ORDER.filter((k) => found[k]).length} of 4 found` : 'Not mapped yet'}</span>
            </div>
            {scene ? (
              <MapView scene={scene} robot={s ? s.robotAt : scene.dock} route={route} selection={selection} reveal={revealPart} label="Room B: what the robot found and where it goes" />
            ) : (
              <p className="muted">{map.noMap ? 'The home map is not set up yet.' : 'Loading the map…'}</p>
            )}
          </div>
          <Activity s={s} />
        </div>
      </div>

      <Toast s={s} />
    </section>
  )
}

type Kind = 'light' | 'ac' | 'strip' | 'switch'
const KINDS: { key: Kind; label: string; icon: IconName }[] = [
  { key: 'light', label: 'Lights', icon: 'home' },
  { key: 'ac', label: 'Air conditioner', icon: 'flow' },
  { key: 'strip', label: 'Power strips', icon: 'power_strip' },
  { key: 'switch', label: 'Switches', icon: 'switch' },
]
type Entry = { kind: Kind; name: string; sub: string; on: boolean; power: boolean; fresh: boolean }

/** Everything in Room B the screen lists: the air conditioner (a WIFI device, known before), then what the robot has found. */
function entries(s: StoryState | null): Entry[] {
  const now = s ? FOUND_PHASE[s.phase] : undefined
  const kind: Record<Found, Kind> = { switch: 'switch', strip1: 'strip', strip2: 'strip', light: 'light' }
  return [
    { kind: 'ac' as Kind, name: 'Air conditioner', sub: 'Room B · WIFI', on: !!s?.acOn, power: true, fresh: false },
    ...FOUND_ORDER.filter((k) => s?.found[k]).map((k) => ({
      kind: kind[k], name: ITEM[k].name, sub: ITEM[k].sub, on: k === 'light' ? !!s?.lightOn : k !== 'switch', power: k !== 'switch', fresh: now === k,
    })),
  ]
}

function Power({ on, name }: { on: boolean; name: string }) {
  return <span className={`power${on ? ' on' : ''}`} role="img" aria-label={`${name}: ${on ? 'on' : 'off'}`}>⏻</span>
}

/** The big card on top, like a home app's header: the room, what the robot is doing, Start. */
function Hero({ s }: { s: StoryState | null }) {
  const n = s ? FOUND_ORDER.filter((k) => s.found[k]).length : 0
  const robot = !s ? 'At the dock' : s.closed ? 'Back to waiting' : s.scanning ? (s.phase === 'back' ? 'Going back to the dock' : 'Mapping Room B') : s.phase === 'move' ? 'Going to the switch' : s.phase === 'press' ? 'At the switch' : 'At the dock'
  return (
    <div className="app-hero">
      <div className="app-hero-top">
        <span className="app-hero-room">Room B</span>
      </div>
      <strong className="app-hero-big">{robot}</strong>
      <div className="app-hero-stats">
        <span><span className="muted small">Found</span><b>{n}/4</b></span>
        <span><span className="muted small">Lights on</span><b>{s?.lightOn ? 1 : 0}</b></span>
        <span><span className="muted small">Air conditioner</span><b>{s?.acOn ? 'On' : 'Off'}</b></span>
      </div>
    </div>
  )
}

function Status({ s }: { s: StoryState | null }) {
  const { chip, tone, text, bar } = describe(s)
  return (
    <div className={`app-reco ${tone}`}>
      <div className="app-reco-head"><span className={`chip ${tone}`}>NOVA · {chip}</span></div>
      <p className="app-reco-text">{text}</p>
      {bar !== null && (
        <div className="story-bar" role="progressbar" aria-label={chip} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(bar * 100)}>
          <span style={{ width: `${Math.round(bar * 100)}%` }} />
        </div>
      )}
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
    case 'look': return { chip: `Mapping ${n}/4`, tone: '', text: 'Air conditioner in view: it is a WIFI device the hub already knows, so nothing to map.', bar: null }
    case 'link': return { chip: `Mapping ${n}/4`, tone: '', text: s.mapped ? 'Linked: the wall switch runs the ceiling light (92%).' : 'Checking which light the wall switch runs…', bar: s.mapped ? null : p / 0.43 }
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
    if (p.key === 'link' && s.mapped) lines.push({ at: at + p.ms * 0.43, text: 'Linked the wall switch to the ceiling light' })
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
function onlyFound(scene: Scene, found: Record<Found, boolean>, mapped: boolean, acSeen: boolean): Scene {
  const ids = new Set(FOUND_ORDER.filter((k) => found[k]).map((k) => FOUND_ID[k]))
  if (acSeen) ids.add(AIRCON_ID)
  const controls = scene.controls.filter((c) => SHOWN_CONTROLS.includes(c.id) && ids.has(c.id))
  const devices = scene.devices.filter((d) => SHOWN_DEVICES.includes(d.id) && ids.has(d.id))
  const links = mapped ? scene.links.filter((l) => ids.has(l.control) && ids.has(l.device)) : []
  return { ...scene, controls, devices, links }
}

const SCANNED = ['Lobby', 'Entry B', 'Room B'] // where the robot drives while it maps
const SEE_CM = 170 // how far around the robot the map is drawn
const TILE_CM = 30 // floors and walls appear in pieces this size

/** The scene as far as the robot has seen it (visited: its positions so far; null: all of the
 * scanned rooms). Floors become tiles and walls short pieces, so the map fills in gradually. */
function reveal(scene: Scene, seenFrom: { x: number; y: number }[] | null): Scene {
  const rooms = scene.rooms.filter((r) => SCANNED.includes(r.room))
  const inside = (x: number, y: number) => rooms.some((r) => x >= r.x - 12 && x <= r.x + r.w + 12 && y >= r.y - 12 && y <= r.y + r.h + 12)
  const near = (x: number, y: number) => !seenFrom || seenFrom.some((p) => Math.hypot(p.x - x, p.y - y) <= SEE_CM)
  const shown = (x: number, y: number) => inside(x, y) && near(x, y)

  const tiles: Scene['rooms'] = []
  for (const r of rooms) {
    let labelled = false
    for (let y = r.y; y < r.y + r.h; y += TILE_CM) {
      for (let x = r.x; x < r.x + r.w; x += TILE_CM) {
        const w = Math.min(TILE_CM, r.x + r.w - x)
        const h = Math.min(TILE_CM, r.y + r.h - y)
        if (!near(x + w / 2, y + h / 2)) continue
        tiles.push({ room: r.room, x, y, w, h, label: !labelled && x === r.x && y === r.y })
        if (x === r.x && y === r.y) labelled = true
      }
    }
  }
  const walls: Scene['walls'] = []
  for (const [x1, y1, x2, y2, th] of scene.walls) {
    const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / TILE_CM))
    for (let i = 0; i < n; i++) {
      const a = { x: x1 + ((x2 - x1) * i) / n, y: y1 + ((y2 - y1) * i) / n }
      const b = { x: x1 + ((x2 - x1) * (i + 1)) / n, y: y1 + ((y2 - y1) * (i + 1)) / n }
      if (shown((a.x + b.x) / 2, (a.y + b.y) / 2)) walls.push([a.x, a.y, b.x, b.y, th])
    }
  }
  const furniture = scene.furniture.filter((f) => shown(f.x + f.w / 2, f.y + f.d / 2))
  const doors = scene.doors.filter(([x1, y1, x2, y2]) => shown((x1 + x2) / 2, (y1 + y2) / 2))
  // Zones in tiles too, so their colours fill in with the floor.
  const zones: Scene['zones'] = []
  for (const { kind, zone: z } of scene.zones) {
    for (let y = z.y; y < z.y + z.h; y += TILE_CM) {
      for (let x = z.x; x < z.x + z.w; x += TILE_CM) {
        const w = Math.min(TILE_CM, z.x + z.w - x)
        const h = Math.min(TILE_CM, z.y + z.h - y)
        if (shown(x + w / 2, y + h / 2)) zones.push({ kind, zone: { x, y, w, h } })
      }
    }
  }
  return { ...scene, rooms: tiles, walls, furniture, doors, zones }
}

/** For the model: whether a part (its floor rectangle) is in the scanned rooms and the robot has been
 * within SEE_CM of it (seenFrom null: all of the scanned rooms). */
function seenPart(scene: Scene, seenFrom: { x: number; y: number }[] | null) {
  const rooms = scene.rooms.filter((r) => SCANNED.includes(r.room))
  return (z: { x: number; y: number; w: number; h: number }) => {
    const cx = z.x + z.w / 2
    const cy = z.y + z.h / 2
    if (!rooms.some((r) => cx >= r.x - 12 && cx <= r.x + r.w + 12 && cy >= r.y - 12 && cy <= r.y + r.h + 12)) return false
    if (!seenFrom) return true
    return seenFrom.some((p) => Math.hypot(Math.max(z.x - p.x, 0, p.x - z.x - z.w), Math.max(z.y - p.y, 0, p.y - z.y - z.h)) <= SEE_CM)
  }
}
