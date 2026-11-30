import { useEffect, useState, useSyncExternalStore } from 'react'
import type { Point } from '../api/proposed'
import { along } from './story'

// "Hyunseo came home", for the demo video (demo/film). A click on the NOVA brand shows a banner at
// the top: "Situation detected: Hyunseo Choi came home". Tapping it opens the Devices map and the
// coming-home routine runs there on its own, from a fixed timeline so a take repeats exactly:
// the air conditioner turns on over Wi-Fi; the ceiling light does not answer over Wi-Fi, so a
// caution shows and the robot routine starts (FR-07: wireless first, a press only after every
// wireless channel failed, C-09). The robot drives the route drawn on the floor from under the
// light to the switch and presses it; the light is on and the situation closes.

/** How much slower than the first cut the take runs (the team asked for 1.3 times). */
export const HC_SLOW = 1.3
const ms = (n: number) => Math.round(n * HC_SLOW)

/** Steps after the tap, in order. Change the times here (before HC_SLOW). */
export const HC_STEPS = [
  { key: 'start', ms: ms(1200) }, // the routine starts
  { key: 'ac_wifi', ms: ms(1500) }, // air conditioner: turning on over Wi-Fi
  { key: 'ac_on', ms: ms(2000) }, // air conditioner on: held long enough to see it on the map
  { key: 'light_wifi', ms: ms(2000) }, // ceiling light: trying Wi-Fi
  { key: 'light_failed', ms: ms(1000) }, // no answer over Wi-Fi: caution
  { key: 'robot', ms: ms(5000) }, // robot routine: drives the route, then presses the switch
  { key: 'pressed', ms: ms(1300) }, // switch pressed, light on
  { key: 'closed', ms: 0 }, // situation closed
] as const

/** Share of the robot step spent driving; the rest is the press at the switch. */
export const HC_DRIVE = 0.8

export type HcStep = (typeof HC_STEPS)[number]['key']
export const HC_MS = HC_STEPS.reduce((n, s) => n + s.ms, 0)
export const HC_AC = 'dev-aircon-b'
export const HC_LIGHT = 'dev-ceiling-b'
export const HC_SWITCH = 'ctl-bed-ceiling'
/** The robot's way in the take: it starts under the ceiling light it is mapped to (as in the
 * filmed hand demo), goes up Room B, out of its door into Entry B and stops at the wall switch's
 * press spot. Points are the ones the robot drove in the scan (src/live/story.ts, src/mocks/layout.ts). */
export const HC_ROUTE: Point[] = [
  { x: 517, y: 695 }, // under the ceiling light (dev-ceiling-b)
  { x: 515, y: 600 },
  { x: 500, y: 520 }, // Room B's door
  { x: 500, y: 460 }, // Entry B
  { x: 484, y: 430 }, // the press spot of the wall switch (ctl-bed-ceiling)
]

export type HcState = {
  t: number
  step: HcStep
  index: number
  /** 0..1 inside the current step. */
  progress: number
  acOn: boolean
  lightOn: boolean
  /** The light did not answer over Wi-Fi. */
  wifiFailed: boolean
  /** 0..1 of the robot routine (the press is at 1). */
  robot: number
  /** 0..1 of the route driven (the robot is at the switch at 1). */
  travelled: number
  /** Where the robot is: under the light until it goes, then along the route. */
  robotAt: Point
  /** At the switch, pressing it. */
  pressing: boolean
  closed: boolean
}

const startOf = (k: HcStep) => HC_STEPS.slice(0, HC_STEPS.findIndex((s) => s.key === k)).reduce((n, s) => n + s.ms, 0)

export function hcAt(t: number): HcState {
  const time = Math.max(0, Math.min(t, HC_MS))
  let at = 0
  let index = HC_STEPS.length - 1
  for (let i = 0; i < HC_STEPS.length; i++) {
    if (time < at + HC_STEPS[i].ms) {
      index = i
      break
    }
    at += HC_STEPS[i].ms
  }
  const step = HC_STEPS[index]
  const progress = step.ms ? (time - at) / step.ms : 1
  const past = (k: HcStep) => index >= HC_STEPS.findIndex((s) => s.key === k)
  const robotStart = startOf('robot')
  const robot = Math.max(0, Math.min(1, (time - robotStart) / HC_STEPS.find((s) => s.key === 'robot')!.ms))
  const travelled = Math.min(1, robot / HC_DRIVE)
  return {
    t: time,
    step: step.key,
    index,
    progress,
    acOn: past('ac_on'),
    lightOn: past('pressed'),
    wifiFailed: past('light_failed'),
    robot,
    travelled,
    robotAt: along(HC_ROUTE, travelled),
    pressing: robot >= HC_DRIVE && !past('pressed'),
    closed: past('closed'),
  }
}

// One clock for the banner (Layout) and the Devices page.
type Store = { stage: 'idle' | 'banner' | 'running'; startedAt: number; pausedAt: number | null }
let store: Store = { stage: 'idle', startedAt: 0, pausedAt: null }
const subs = new Set<() => void>()
const set = (s: Store) => {
  store = s
  subs.forEach((f) => f())
}
const subscribe = (f: () => void) => {
  subs.add(f)
  return () => subs.delete(f)
}

export const homecoming = {
  /** The banner: "Situation detected". */
  show: () => set({ stage: 'banner', startedAt: 0, pausedAt: null }),
  /** The banner was tapped: the routine starts now. */
  run: () => set({ stage: 'running', startedAt: performance.now(), pausedAt: null }),
  reset: () => set({ stage: 'idle', startedAt: 0, pausedAt: null }),
  /** P key, for the take. */
  togglePause: () => {
    if (store.stage !== 'running') return
    const now = performance.now()
    set(store.pausedAt === null ? { ...store, pausedAt: now } : { ...store, startedAt: store.startedAt + now - store.pausedAt, pausedAt: null })
  },
}

/** The stage and, while running, the time since the tap (ticks every frame until the end). */
export function useHomecoming(): { stage: Store['stage']; t: number } {
  const s = useSyncExternalStore(subscribe, () => store)
  const [now, setNow] = useState(() => performance.now())
  useEffect(() => {
    if (s.stage !== 'running' || s.pausedAt !== null) return
    let raf = 0
    const tick = () => {
      const n = performance.now()
      setNow(n)
      if (n - s.startedAt < HC_MS) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [s])
  const t = s.stage === 'running' ? Math.min(HC_MS, Math.max(0, (s.pausedAt ?? now) - s.startedAt)) : 0
  return { stage: s.stage, t }
}
