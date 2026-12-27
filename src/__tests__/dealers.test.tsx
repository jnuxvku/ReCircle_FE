import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App'
import { api } from '../api'
import { inArea } from '../api/public-maps'
import { DEALERS } from '../dealers'

vi.mock('../LiveMap', async (orig) => ({
  ...(await orig<typeof import('../LiveMap')>()),
  LiveMap: ({ fit }: { fit?: [number, number][] }) => <i data-testid="fit">{JSON.stringify(fit ?? null)}</i>,
}))
const places = { features: [{ properties: { name: 'Đường Lê Duẩn', district: 'Hải Châu' }, geometry: { coordinates: [108.2219, 16.0716] } }] }

beforeEach(async () => {
  vi.stubGlobal('fetch', async () => Response.json(places))
  const getCurrentPosition = (ok: (p: unknown) => void) => ok({ coords: { latitude: 16.037, longitude: 108.244 } })
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { geolocation: { getCurrentPosition } }))
  await api.reset()
  await api.addSamples()
  localStorage.clear()
  localStorage.setItem('recircle.role', 'collector')
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('lists every place once, inside Da Nang', () => {
  expect(new Set(DEALERS.map((d) => d.id)).size).toBe(9)
  expect(DEALERS.every((d) => inArea(d.lat, d.lng))).toBe(true)
})

it('goes from the user to the nearest dealer, or to the one they pick', async () => {
  window.location.hash = '#/route'
  const user = userEvent.setup()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /Drop-off: Tân Thành Đạt/ }))
  await waitFor(() => expect(screen.getByTestId('fit').textContent).toMatch(/^\[\[16\.037,108\.244\].*\[16\.0367,108\.2437\]\]$/))
  await user.click(screen.getByRole('button', { name: /Green Da Nang/ }))
  expect(await screen.findByRole('button', { name: /Drop-off: Green Da Nang/ })).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('adds a place the user knows, keeps it, and removes it', async () => {
  window.location.hash = '#/route'
  const user = userEvent.setup()
  const first = render(<App />)
  await user.click(await screen.findByRole('button', { name: /Drop-off:/ }))
  await user.click(screen.getByRole('button', { name: 'Add a place I know' }))
  const save = screen.getByRole('button', { name: 'Add and use this place' }) as HTMLButtonElement
  await user.type(screen.getByLabelText('Name'), 'Cô Ba')
  expect(save.disabled).toBe(true)
  await user.type(screen.getByLabelText('Where is it?'), 'le duan')
  await user.click(await screen.findByRole('button', { name: /Đường Lê Duẩn/ }))
  await user.click(save)
  first.unmount()
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /Drop-off: Cô Ba/ }))
  await user.click(screen.getByRole('button', { name: 'Remove Cô Ba' }))
  expect(await screen.findByRole('button', { name: /Drop-off: Tân Thành Đạt/ })).toBeTruthy()
})

it('opens the home map around the user', async () => {
  window.location.hash = '#/home'
  render(<App />)
  await waitFor(() => expect(screen.getByTestId('fit').textContent).toBe('[[16.037,108.244]]'))
})
