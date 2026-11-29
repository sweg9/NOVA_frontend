import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon, type IconName } from '../components/Icon'
import { MapView } from '../map/MapView'
import type { Scene, Selection, Stop } from '../map/model'
import { useScene } from '../map/useScene'
import { AIRCON_ID, FOUND_ID, FOUND_ORDER, PHASES, ROUTE, ROUTE_SHARES, SHOWN_CONTROLS, SHOWN_DEVICES, STORY_MS, MAPPING_MS, MAPPED_AT, SAMPLE_MS, recognising, storyAt, visited, type Found, type StoryState } from '../live/story'

// "You came home" for the video (src/live/story.ts), laid out like a home app: one status card on
// top, the map, the room's devices as a list with a power button each, and what happened. The map
// starts empty: the switch, the power strips and the light appear as the robot finds them.
// The robot's own view is put beside the dashboard in the video edit, not on this page.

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

  const n = FOUND_ORDER.filter((k) => found[k]).length
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'p' || e.key === 'P') setPaused((x) => !x)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  const head = headline(s)
  const step = stepOf(s)
  return (
    <section className="story fm">
      <p className="fm-kicker fm-home-kicker"><span className="fm-kicker-bar" aria-hidden="true" />Welcome home<span className="fm-kicker-right">Coming-home routine</span></p>
      <h2 className="fm-title" aria-live="polite">{head[0]}<br /><span>{head[1]}</span></h2>
      <p className="fm-sub">{describe(s).text}</p>

      <ol className="fm-steps" aria-label="Coming-home steps">
        {STEPS.map((label, i) => (
          <li key={label} className={i < step ? 'done' : i === step ? 'now' : ''} aria-current={i === step ? 'step' : undefined}>
            <span className="fm-step-dot">{i < step ? <Icon name="check" size={14} /> : i + 1}</span>
            <span className="fm-step-label">{label}</span>
          </li>
        ))}
      </ol>

      {s?.phase === 'alert' ? (
        <div className="fm-situation">
          <span className="fm-situation-kicker">Situation detected</span>
          <div className="fm-situation-row">
            <span className="fm-situation-icon"><Icon name="home" size={28} /></span>
            <div><strong>You came home</strong><span>Entry B · the front door opened</span></div>
          </div>
          <Bar value={s.progress} label="Getting things ready" dark />
        </div>
      ) : (
        <div className="fm-map">
          <div className="fm-map-top">
            <span className="fm-map-room"><span aria-hidden="true" />Room B · indoor map</span>
            <span className="fm-map-pill">{mapPill(s, n)}</span>
          </div>
          {scene ? (
            <MapView scene={scene} robot={s ? s.robotAt : scene.dock} route={route} selection={selection} reveal={revealPart} label="Room B: what the robot found and where it goes" />
          ) : (
            <p className="muted">{map.noMap ? 'The home map is not set up yet.' : 'Loading the map…'}</p>
          )}
          <div className="fm-map-foot">
            {s && !s.scanning ? <><span>From · Lobby</span><span>Entry B · wall switch<Icon name="chevron" size={12} /></span></> : <><span>Mapping · Room B</span><span>{`${n} of 4 found`}</span></>}
          </div>
        </div>
      )}

      {s?.phase === 'connect' && (
        <div className="fm-block">
          <div className="fm-row-head"><h3>Which robot goes?</h3><span>1 available</span></div>
          <div className="fm-robot selected">
            <Icon name="robot" size={24} />
            <div><strong>NOVA hand</strong><span>Linear actuators · dock in the lobby</span></div>
            <span className="fm-robot-state">Selected</span>
          </div>
        </div>
      )}

      {s && FOUND_PHASE[s.phase] && <Bar value={recognising(s.progress)} label={`Recognising the ${ITEM[FOUND_PHASE[s.phase]].name.toLowerCase().replace(/ \d$/, '')}`} />}
      {s?.phase === 'connect' && <Bar value={s.progress} label={s.progress >= 1 ? 'Connected to NOVA hand' : 'Connecting to NOVA hand'} />}
      {s?.phase === 'move' && <Bar value={s.travelled} label="Moving to the wall switch" />}
      {s?.phase === 'press' && <Bar value={s.progress} label="Pressing the switch" />}

      {s?.scanning ? (
        <div className="fm-block">
          <div className="fm-row-head"><h3>Found in Room B</h3><span>{`${n} of 4`}</span></div>
          {n === 0 && <p className="fm-empty">The robot is still looking.</p>}
          {FOUND_ORDER.filter((k) => found[k]).map((k) => (
            <div key={k} className="fm-task">
              <span className="fm-task-icon on"><Icon name={FOUND_ICON[k]} size={22} /></span>
              <div><strong>{ITEM[k].name}</strong><span>{ITEM[k].sub}</span></div>
              <span className="fm-task-state">{now === k ? 'New' : 'Mapped'}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="fm-block">
          <div className="fm-row-head"><h3>Getting home ready</h3><span>{`${tasksDone(s)} / 2 done`}</span></div>
          <div className="fm-task">
            <span className={`fm-task-icon${s?.acOn ? ' on' : ''}`}><Icon name="aircon" size={22} /></span>
            <div><strong>Air conditioner</strong><span>WIFI · turned on by the hub</span></div>
            <span className={`fm-task-state${s?.acOn ? ' on' : ''}`}>{s?.acOn ? <><Icon name="check" size={14} />On</> : 'Waiting'}</span>
          </div>
          <div className="fm-task">
            <span className={`fm-task-icon${s?.lightOn ? ' on' : ''}`}><Icon name="bulb" size={22} /></span>
            <div><strong>Ceiling light</strong><span>Wall switch · pressed by the robot</span></div>
            <span className={`fm-task-state${s?.lightOn ? ' on' : ''}`}>{lightState(s)}</span>
          </div>
        </div>
      )}

      {s?.closed && (
        <div className="fm-done">
          <span className="fm-done-icon"><Icon name="check" size={20} /></span>
          <div><strong>Coming home is done</strong><span>Air conditioner over WIFI · wall switch pressed by the robot</span></div>
        </div>
      )}

      <Toast s={s} />
    </section>
  )
}

const FOUND_ICON: Record<Found, IconName> = { switch: 'switch', strip1: 'power_strip', strip2: 'power_strip', light: 'bulb' }

const STEPS = ['Mapping', 'Situation', 'Tasks', 'Robot', 'Move & press', 'Done']

/** Which step of the step bar the story is at. */
function stepOf(s: StoryState | null): number {
  if (!s || s.scanning) return 0
  if (s.phase === 'alert') return 1
  if (s.phase === 'plan' || s.phase === 'wireless') return 2
  if (s.phase === 'connect') return 3
  if (s.phase === 'move' || s.phase === 'press') return 4
  return 5
}

/** The two-line headline for each part of the story (Figma copy). */
function headline(s: StoryState | null): [string, string] {
  if (!s || s.scanning) return ['First,', 'a look around Room B.']
  switch (s.phase) {
    case 'alert': return ['Welcome back,', 'you are home.']
    case 'plan': case 'wireless': return ['Cool air,', 'and some light.']
    case 'connect': return ['Connecting', 'to the robot.']
    case 'move': return ['On the way', 'to turn on the light.']
    case 'press': return ['Last step,', 'the switch.']
    default: return ['All done:', 'the light and the air are on.']
  }
}

const mapPill = (s: StoryState | null, n: number) =>
  !s ? 'Not mapped yet' : s.scanning ? `${n} of 4 found` : s.closed ? 'Done' : s.phase === 'move' ? 'Moving' : s.phase === 'press' ? 'At the switch' : 'Route ready'
const tasksDone = (s: StoryState | null) => (s?.acOn ? 1 : 0) + (s?.lightOn ? 1 : 0)
function lightState(s: StoryState | null) {
  if (s?.lightOn) return <><Icon name="check" size={14} />On</>
  if (!s || s.phase === 'alert' || s.phase === 'plan' || (s.phase === 'wireless' && !s.acOn)) return 'Waiting'
  if (s.phase === 'move') return 'Moving'
  if (s.phase === 'press') return 'Pressing'
  return 'Needs the robot'
}

function Bar({ value, label, dark = false }: { value: number; label: string; dark?: boolean }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100)
  return (
    <div className={`fm-bar${dark ? ' dark' : ''}`}>
      <div className="fm-bar-head"><span>{label}</span><span className="fm-bar-pct">{`${pct}%`}</span></div>
      <div className="fm-bar-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div>
    </div>
  )
}

/** The status card: a label, one plain sentence, and a bar while something takes time. */
function describe(s: StoryState | null): { chip: string; tone: string; text: string; bar: number | null } {
  if (!s) return { chip: 'Ready', tone: '', text: 'Room B is not mapped yet.', bar: null }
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
    case 'look': return { chip: `Mapping ${n}/4`, tone: '', text: 'The air conditioner is in view. The hub already controls it over WIFI, so it is not mapped.', bar: null }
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
