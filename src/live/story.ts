import type { Point } from '../api/proposed'

// The "you came home" story for the video, as a fixed timeline: the situation arrives, the plan
// picks the air conditioner and Room B's ceiling light, the air conditioner goes on over WIFI, the
// light has no wireless channel so the robot is chosen, connects, drives to Switch 1 and presses
// it. Everything on screen is worked out from the time since Start, so a take can be repeated
// exactly. Positions come from the scan (src/mocks/layout.ts); the timings are fixed.

export const PHASES = [
  { key: 'alert', ms: 2500, title: 'Situation: you came home' },
  { key: 'plan', ms: 3500, title: 'Plan: what to turn on' },
  { key: 'wireless', ms: 4000, title: 'Wireless first' },
  { key: 'robot', ms: 3000, title: 'Choose the robot and the route' },
  { key: 'connect', ms: 3500, title: 'Connect to the robot' },
  { key: 'move', ms: 9000, title: 'Robot drives to Switch 1' },
  { key: 'press', ms: 4500, title: 'Safety check, press, camera check' },
  { key: 'done', ms: 0, title: 'Situation closed' },
] as const

export type PhaseKey = (typeof PHASES)[number]['key']
export const STORY_MS = PHASES.reduce((n, p) => n + p.ms, 0)

/** Only the right room (Room B) was scanned for the video, with its switch and two power strips
 * mapped: the map on this page shows those and Room B's ceiling light, nothing else. */
export const SHOWN_CONTROLS = ['ctl-bed-ceiling', 'ctl-bed-strip', 'ctl-bed-strip-2']
export const SHOWN_DEVICES = ['dev-ceiling-b']

/** Dock in the lobby → Entry B's door to the lobby → in front of Room B's switch (map cm, along the walls). */
export const ROUTE: Point[] = [
  { x: 350, y: 440 },
  { x: 445, y: 457 },
  { x: 484, y: 457 },
  { x: 484, y: 430 },
]

export const SUBSTEPS: Partial<Record<PhaseKey, string[]>> = {
  plan: ['Read the door sensor event', 'Match the routine "Coming home"', 'Pick the devices and actions'],
  connect: ['Find the robot on the hub', 'Open the control link', 'Arm the safety gate'],
  press: ['Safety gate: nobody in the work area', 'Press Switch 1 once', 'Camera check: the light is on'],
}

export type StoryState = {
  t: number
  phase: PhaseKey
  index: number
  /** 0..1 inside the current phase. */
  progress: number
  acOn: boolean
  lightOn: boolean
  robotAt: Point
  /** 0..1 along the route. */
  travelled: number
  routeCm: number
  phoneVisible: boolean
  closed: boolean
}

const segLen = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
export const routeLength = (r: Point[]) => r.slice(1).reduce((n, p, i) => n + segLen(r[i], p), 0)

/** The point at a share 0..1 of the route's length. */
export function along(r: Point[], share: number): Point {
  let left = Math.max(0, Math.min(1, share)) * routeLength(r)
  for (let i = 1; i < r.length; i++) {
    const d = segLen(r[i - 1], r[i])
    if (left <= d) {
      const k = d === 0 ? 0 : left / d
      return { x: Math.round(r[i - 1].x + (r[i].x - r[i - 1].x) * k), y: Math.round(r[i - 1].y + (r[i].y - r[i - 1].y) * k) }
    }
    left -= d
  }
  return r[r.length - 1]
}

/** For each point of the route, the share of the route's length driven when the robot is there. */
export const ROUTE_SHARES: number[] = ROUTE.map((_, i) => routeLength(ROUTE.slice(0, i + 1)) / routeLength(ROUTE))

export function storyAt(t: number): StoryState {
  let start = 0
  let index = PHASES.length - 1
  for (let i = 0; i < PHASES.length; i++) {
    if (PHASES[i].ms === 0 || t < start + PHASES[i].ms) {
      index = i
      break
    }
    start += PHASES[i].ms
  }
  const p = PHASES[index]
  const progress = p.ms ? Math.min(1, (t - start) / p.ms) : 1
  const after = (k: PhaseKey) => index > PHASES.findIndex((x) => x.key === k)
  const travelled = after('move') ? 1 : p.key === 'move' ? progress : 0
  return {
    t,
    phase: p.key,
    index,
    progress,
    acOn: after('wireless') || (p.key === 'wireless' && progress >= 0.6),
    lightOn: after('press') || (p.key === 'press' && progress >= 0.7),
    robotAt: along(ROUTE, travelled),
    travelled,
    routeCm: Math.round(routeLength(ROUTE)),
    phoneVisible: p.key === 'move' || p.key === 'press',
    closed: p.key === 'done',
  }
}
