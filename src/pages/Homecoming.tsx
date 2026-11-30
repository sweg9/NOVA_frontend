import { Icon } from '../components/Icon'
import { HC_AC, HC_LIGHT, HC_ROUTE, HC_SWITCH, type HcState } from '../live/homecoming'
import { routeLength } from '../live/story'
import type { Scene, Selection, Stop } from '../map/model'
import type { Zone } from '../map/roomMap'
import { SHOWN_CONTROLS, SHOWN_DEVICES } from '../live/story'

// The coming-home routine on the Devices page, for the demo video (src/live/homecoming.ts).

// Only Room B: its rooms around the route (Room B, the Entry B corridor with the switch, and the
// lobby where the robot docks) and Room B's switch, power strips, ceiling light and air conditioner.
const ROOMS = ['Room B', 'Entry B', 'Lobby']
const CROP = { x0: 330, y0: 345, x1: 680, y1: 845 } // cm: Room B, Entry B and the dock

/** The 3D view of the take: from above the far end of Room B, looking past the robot (under the ceiling light) along its route to the switch. */
export const HC_VIEW = { position: [8.85, 8.7, 7.18] as [number, number, number], target: [4.6, 0.3, 5.9] as [number, number, number] }

/** Whether a part of the map team's model is in the rooms shown. */
export function inRoomB(scene: Scene) {
  const rooms = scene.rooms.filter((r) => ROOMS.includes(r.room))
  return (z: Zone) => {
    const cx = z.x + z.w / 2
    const cy = z.y + z.h / 2
    return rooms.some((r) => cx >= r.x - 12 && cx <= r.x + r.w + 12 && cy >= r.y - 12 && cy <= r.y + r.h + 12)
  }
}

/** The scene cut to Room B, framed on it (origin and size are the crop). */
export function roomBScene(scene: Scene): Scene {
  const inside = inRoomB(scene)
  const pt = (x: number, y: number) => inside({ x, y, w: 0, h: 0 })
  const controls = scene.controls.filter((c) => SHOWN_CONTROLS.includes(c.id))
  const devices = scene.devices.filter((d) => SHOWN_DEVICES.includes(d.id))
  const ids = new Set([...controls.map((c) => c.id), ...devices.map((d) => d.id)])
  return {
    ...scene,
    rooms: scene.rooms.filter((r) => ROOMS.includes(r.room)),
    walls: scene.walls.filter(([x1, y1, x2, y2]) => pt((x1 + x2) / 2, (y1 + y2) / 2)),
    furniture: scene.furniture.filter((f) => pt(f.x + f.w / 2, f.y + f.d / 2)),
    doors: scene.doors.filter(([x1, y1, x2, y2]) => pt((x1 + x2) / 2, (y1 + y2) / 2)),
    zones: scene.zones.filter(({ zone }) => inside(zone)),
    controls,
    devices,
    links: scene.links.filter((l) => ids.has(l.control) && ids.has(l.device)),
    origin: { x: CROP.x0, y: CROP.y0 },
    size: { w: CROP.x1, h: CROP.y1 },
  }
}

const SHARES = HC_ROUTE.map((_, i) => routeLength(HC_ROUTE.slice(0, i + 1)) / routeLength(HC_ROUTE))

/** What the map shows: the device being worked on, the robot, the route still ahead of it once
 * Wi-Fi failed, which devices are on, and the switch while it is pressed. */
export function hcMap(s: HcState): { selection: Selection; route: Stop[]; on: string[]; press: boolean } {
  const route: Stop[] = s.wifiFailed && !s.lightOn
    ? HC_ROUTE.slice(1).map((at, i, all) => {
        const last = i === all.length - 1
        return { n: last ? 1 : 100 + i, at, key: `hc${i}`, via: !last, done: s.travelled >= SHARES[i + 1] && !last }
      })
    : []
  const selection: Selection =
    s.step === 'start' ? null
      : s.step === 'ac_wifi' || s.step === 'ac_on' ? { kind: 'device', id: HC_AC }
        : s.step === 'robot' ? (s.pressing ? { kind: 'control', id: HC_SWITCH } : null)
          : { kind: 'device', id: HC_LIGHT }
  const on = [...(s.acOn ? [HC_AC] : []), ...(s.lightOn ? [HC_LIGHT] : [])]
  return { selection, route, on, press: s.pressing }
}

function headline(s: HcState): string {
  switch (s.step) {
    case 'start': return 'Starting the coming-home routine'
    case 'ac_wifi': return 'Turning on the air conditioner'
    case 'ac_on': return 'Air conditioner on over Wi-Fi'
    case 'light_wifi': return 'Turning on the ceiling light'
    case 'light_failed': return 'The light did not answer over Wi-Fi'
    case 'robot': return 'The robot presses the switch'
    case 'pressed': return 'Ceiling light on'
    default: return 'Situation closed'
  }
}

export function HomecomingPanel({ s }: { s: HcState }) {
  const acTrying = s.step === 'ac_wifi'
  const lightTrying = s.step === 'light_wifi'
  const lightStarted = s.index >= 3
  const pct = Math.round(s.robot * 100)
  return (
    <section className="hc-panel" aria-label="Coming-home routine">
      <div className="hc-head">
        <div>
          <span className="hc-kicker">{s.closed ? 'Hyunseo Choi came home' : 'Coming-home routine · automatic'}</span>
          <h2 aria-live="polite">{headline(s)}</h2>
        </div>
        <span className={`badge${s.closed ? ' Verified' : ''}`}>{s.closed ? 'Closed' : 'Running'}</span>
      </div>

      <div className={`fm-task${s.step === 'ac_on' ? ' hc-flash' : ''}`}>
        <span className={`fm-task-icon${s.acOn ? ' on' : ''}`}><Icon name="aircon" size={22} /></span>
        <div><strong>Air conditioner</strong><span>{s.acOn ? 'Turned on over Wi-Fi' : acTrying ? 'Turning on over Wi-Fi…' : 'Wi-Fi · waiting'}</span></div>
        <span className={`fm-task-state${s.acOn ? ' on' : ''}`}>{s.acOn ? <><Icon name="check" size={14} />On</> : acTrying ? 'Turning on' : 'Waiting'}</span>
      </div>

      <div className="fm-task">
        <span className={`fm-task-icon${s.lightOn ? ' on' : s.wifiFailed ? ' warn' : ''}`}><Icon name={s.wifiFailed && !s.lightOn ? 'alert' : 'bulb'} size={22} /></span>
        <div>
          <strong>Ceiling light</strong>
          <span>{s.lightOn ? 'Wi-Fi failed · pressed by the robot' : s.wifiFailed ? 'No answer over Wi-Fi' : lightTrying ? 'Turning on over Wi-Fi…' : 'Wi-Fi · waiting'}</span>
        </div>
        <span className={`fm-task-state${s.lightOn ? ' on' : s.wifiFailed ? ' warn' : ''}`}>
          {s.lightOn ? <><Icon name="check" size={14} />On</> : s.wifiFailed ? 'Caution' : lightTrying ? 'Turning on' : lightStarted ? 'Turning on' : 'Waiting'}
        </span>
      </div>

      {s.wifiFailed && (
        <div className="hc-robot">
          <div className="fm-task">
            <span className="fm-task-icon on"><Icon name="robot" size={22} /></span>
            <div><strong>NOVA hand</strong><span>{s.robot >= 1 ? 'Pressed the wall switch once' : s.pressing ? 'At the switch: pressing it once' : 'Robot routine: to the wall switch in Entry B'}</span></div>
            <span className="fm-task-state on">{s.robot < 1 ? `${pct}%` : <><Icon name="check" size={14} />Done</>}</span>
          </div>
          <div className="fm-bar-track" role="progressbar" aria-label="Robot routine" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div>
        </div>
      )}

      {s.closed && (
        <div className="fm-done">
          <span className="fm-done-icon"><Icon name="check" size={20} /></span>
          <div><strong>Situation closed</strong><span>Air conditioner over Wi-Fi · ceiling light by the robot</span></div>
        </div>
      )}
      <HcToast s={s} />
    </section>
  )
}

function HcToast({ s }: { s: HcState }) {
  const msg =
    s.step === 'start' ? { text: 'Coming-home routine started', warn: false }
      : s.step === 'ac_on' ? { text: 'Air conditioner turned on', warn: false }
        : s.step === 'light_failed' || (s.step === 'robot' && s.robot < 0.3) ? { text: 'Ceiling light: no answer over Wi-Fi', warn: true }
          : s.step === 'pressed' ? { text: 'Switch pressed: the ceiling light is on', warn: false }
            : s.closed ? { text: 'Situation closed', warn: false }
              : null
  if (!msg) return null
  return (
    <div className="story-toast hc-toast" role="status">
      {msg.warn && <span className="hc-toast-warn" aria-hidden="true">!</span>}
      {msg.text}
    </div>
  )
}
