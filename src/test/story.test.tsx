import { PHASES, ROUTE, STORY_MS, along, routeLength, storyAt } from '../live/story'

describe('Coming home playback', () => {
  it('starts with the situation and ends closed, with both devices on', () => {
    expect(storyAt(0)).toMatchObject({ phase: 'alert', acOn: false, lightOn: false, closed: false })
    expect(storyAt(STORY_MS)).toMatchObject({ phase: 'done', acOn: true, lightOn: true, closed: true, travelled: 1 })
  })

  it('FR-07: the air conditioner goes on over wireless before the robot moves; the light only after the press', () => {
    const start = (k: string) => PHASES.slice(0, PHASES.findIndex((p) => p.key === k)).reduce((n, p) => n + p.ms, 0)
    const s = storyAt(start('move') + 10)
    expect(s.acOn).toBe(true)
    expect(s.lightOn).toBe(false)
    expect(storyAt(start('press') + 100).lightOn).toBe(false) // the gate and the press come first (C-04)
  })

  it('FR-09: the robot follows the route along the walls from the dock to the switch in Room B', () => {
    expect(along(ROUTE, 0)).toEqual(ROUTE[0])
    expect(along(ROUTE, 1)).toEqual(ROUTE[ROUTE.length - 1])
    expect(Math.round(routeLength(ROUTE))).toBe(163)
  })
})
