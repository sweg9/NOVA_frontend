import { Icon } from '../components/Icon'
import { HC_AC, HC_LIGHT, HC_ROUTE, HC_SWITCH, type HcState } from '../live/homecoming'
import type { Selection, Stop } from '../map/model'

// The coming-home routine on the Devices page, for the demo video (src/live/homecoming.ts).

/** What the map shows: the device being worked on, and the robot's route once Wi-Fi failed. */
export function hcMap(s: HcState): { selection: Selection; route: Stop[] } {
  const route: Stop[] = s.wifiFailed
    ? HC_ROUTE.slice(1).map((at, i, all) => {
        const last = i === all.length - 1
        return { n: last ? 1 : 100 + i, at, key: `hc${i}`, via: !last, done: s.lightOn }
      })
    : []
  const selection: Selection =
    s.step === 'start' ? null
      : s.step === 'ac_wifi' || s.step === 'ac_on' ? { kind: 'device', id: HC_AC }
        : s.step === 'robot' ? { kind: 'control', id: HC_SWITCH }
          : { kind: 'device', id: HC_LIGHT }
  return { selection, route }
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

      <div className="fm-task">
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
            <div><strong>NOVA hand</strong><span>{s.robot < 1 ? 'Robot routine: to the wall switch in Entry B' : 'Pressed the wall switch once'}</span></div>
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
