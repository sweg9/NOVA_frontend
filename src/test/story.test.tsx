import { FOUND_ORDER, PHASES, ROUTE, STORY_MS, along, routeLength, storyAt } from '../live/story'

const start = (k: string) => PHASES.slice(0, PHASES.findIndex((p) => p.key === k)).reduce((n, p) => n + p.ms, 0)

describe('Coming home', () => {
  it('starts with nothing found and ends closed, with both devices on', () => {
    expect(storyAt(0)).toMatchObject({ phase: 'enter', scanning: true, acOn: false, lightOn: false, closed: false })
    expect(Object.values(storyAt(0).found).every((x) => !x)).toBe(true)
    expect(storyAt(STORY_MS)).toMatchObject({ phase: 'done', acOn: true, lightOn: true, closed: true, travelled: 1 })
  })

  it('FR-01, FR-02: finds the switch, the two power strips and the light in that order, then maps the switch to the light', () => {
    const order = FOUND_ORDER.map((k) => PHASES.findIndex((p) => p.key === `find_${k === 'switch' ? 'switch' : k}`))
    expect(order).toEqual([...order].sort((a, b) => a - b))
    const mid = storyAt(start('find_strip2') + 10)
    expect(mid.found).toEqual({ switch: true, strip1: true, strip2: false, light: false })
    expect(mid.mapped).toBe(false)
    expect(storyAt(start('back')).mapped).toBe(true)
  })

  it('FR-07: the air conditioner goes on over wireless before the robot moves; the light only after the press (C-04)', () => {
    const s = storyAt(start('move') + 10)
    expect(s.acOn).toBe(true)
    expect(s.lightOn).toBe(false)
    expect(storyAt(start('press') + 100).lightOn).toBe(false)
  })

  it('FR-09: the robot drives along the walls from the dock to the switch in Entry B', () => {
    expect(along(ROUTE, 0)).toEqual(ROUTE[0])
    expect(along(ROUTE, 1)).toEqual(ROUTE[ROUTE.length - 1])
    expect(Math.round(routeLength(ROUTE))).toBe(163)
  })
})
