import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { LiveStateProvider } from '../live/LiveProvider'
import { initialLive } from '../live/live'
import { HC_DRIVE, HC_MS, HC_ROUTE, HC_STEPS, hcAt, homecoming } from '../live/homecoming'
import { hcMap } from '../pages/Homecoming'

const start = (k: string) => HC_STEPS.slice(0, HC_STEPS.findIndex((s) => s.key === k)).reduce((n, s) => n + s.ms, 0)

describe('Hyunseo came home (demo timeline)', () => {
  it('starts with nothing on and ends closed with both devices on', () => {
    expect(hcAt(0)).toMatchObject({ step: 'start', acOn: false, lightOn: false, wifiFailed: false, closed: false })
    expect(hcAt(HC_MS)).toMatchObject({ step: 'closed', acOn: true, lightOn: true, wifiFailed: true, closed: true, robot: 1 })
  })

  it('FR-07, C-09: wireless first; the robot only after the light failed over Wi-Fi', () => {
    expect(hcAt(start('ac_on')).acOn).toBe(true)
    expect(hcAt(start('ac_on')).wifiFailed).toBe(false)
    const tryingLight = hcAt(start('light_wifi') + 10)
    expect(tryingLight).toMatchObject({ acOn: true, wifiFailed: false, robot: 0 })
    expect(hcMap(tryingLight).route).toEqual([]) // no route before Wi-Fi failed
    const failed = hcAt(start('light_failed') + 10)
    expect(failed.wifiFailed).toBe(true)
    expect(hcMap(failed).route.length).toBeGreaterThan(0)
  })

  it('runs 1.3 times slower than the first cut', () => {
    expect(start('pressed') - start('robot')).toBe(6500)
  })

  it('FR-09: the robot drives the route from under the light to the switch, then presses it; the light is on only then', () => {
    expect(hcAt(start('robot')).robotAt).toEqual(HC_ROUTE[0])
    const half = hcAt(start('robot') + (start('pressed') - start('robot')) * HC_DRIVE * 0.5)
    expect(half.travelled).toBeCloseTo(0.5, 1)
    expect(half.pressing).toBe(false)
    const atSwitch = hcAt(start('pressed') - 10)
    expect(atSwitch.robotAt).toEqual(HC_ROUTE[HC_ROUTE.length - 1])
    expect(atSwitch).toMatchObject({ pressing: true, lightOn: false })
    expect(hcAt(start('pressed')).lightOn).toBe(true)
  })

  it('shows the air conditioner on before the light is tried', () => {
    const s = hcAt(start('ac_on') + 10)
    expect(hcMap(s).on).toEqual(['dev-aircon-b'])
    expect(hcMap(hcAt(HC_MS)).on).toEqual(['dev-aircon-b', 'dev-ceiling-b'])
  })
})

describe('the NOVA brand starts the demo', () => {
  afterEach(() => act(() => homecoming.reset()))

  it('shows the banner, and the banner opens Devices with the routine', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={qc}>
        <LiveStateProvider value={{ ...initialLive, connected: true }}>
          <MemoryRouter initialEntries={['/']}>
            <App />
          </MemoryRouter>
        </LiveStateProvider>
      </QueryClientProvider>,
    )
    await screen.findByRole('button', { name: 'Sign out' })
    expect(screen.queryByRole('button', { name: 'Situation detected: Hyunseo Choi came home' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'NOVA home' }))
    await userEvent.click(screen.getByRole('button', { name: 'Situation detected: Hyunseo Choi came home' }))
    expect(await screen.findByRole('region', { name: 'Coming-home routine' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Situation detected: Hyunseo Choi came home' })).not.toBeInTheDocument()
  })
})
