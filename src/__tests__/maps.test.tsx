import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { api } from '../api'
import { publicPlaces, publicRoute } from '../api/public-maps'

vi.mock('../LiveMap', async (orig) => ({
  ...(await orig<typeof import('../LiveMap')>()),
  LiveMap: ({ fit }: { fit?: [number, number][] }) => <i data-testid="fit">{JSON.stringify(fit ?? null)}</i>,
  PinMap: ({ onMove }: { onMove: (at: [number, number]) => void }) => <button type="button" onClick={() => onMove([16.05, 108.24])}>move map</button>,
}))

let urls: string[] = []
const trip = { waypoints: [{ waypoint_index: 0 }, { waypoint_index: 2 }, { waypoint_index: 1 }, { waypoint_index: 3 }] }
const route = { routes: [{ distance: 4321, duration: 601, geometry: { coordinates: [[108.2, 16.06], [108.22, 16.07]] } }] }
const places = { features: [{ properties: { name: 'Đường Lê Duẩn', district: 'Hải Châu' }, geometry: { coordinates: [108.2219, 16.0716] } }, { properties: { name: 'Huế' }, geometry: { coordinates: [107.58, 16.46] } }] }

beforeEach(async () => {
  urls = []
  vi.stubGlobal('fetch', async (url: string) => {
    urls.push(url)
    return Response.json(url.includes('/trip/') ? trip : url.includes('/route/') ? route : places)
  })
  await api.reset()
  await api.addSamples()
  localStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('public maps', () => {
  it('keeps only places in Da Nang', async () => {
    expect(await publicPlaces('le duan')).toEqual([{ name: 'Đường Lê Duẩn', area: 'Hải Châu', lat: 16.0716, lng: 108.2219 }])
    expect(await publicPlaces('a')).toEqual([])
  })

  it('asks for the road route in the best order', async () => {
    const r = await publicRoute([[16, 108.1], [16.1, 108.2], [16.05, 108.3], [16.07, 108.22]], true)
    expect(r).toMatchObject({ order: [0, 2, 1, 3], km: 4.3, min: 11, line: [[16.06, 108.2], [16.07, 108.22]] })
    expect(urls[1]).toContain('108.1,16;108.3,16.05;108.2,16.1;108.22,16.07')
  })

  it('reports a failing service as one error', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 429 }))
    await expect(publicRoute([[16, 108.1], [16.1, 108.2]], false)).rejects.toMatchObject({ code: 'MAP_UNAVAILABLE' })
  })
})

describe('screens', () => {
  it('posts only from a picked address, keeping the typed house number', async () => {
    window.location.hash = '#/post/new'
    const user = userEvent.setup()
    render(<App />)
    const box = (await screen.findByLabelText('Pickup spot')) as HTMLInputElement
    const submit = screen.getByRole('button', { name: 'Post for free' }) as HTMLButtonElement
    await user.clear(box)
    await user.type(box, '24 le duan')
    expect(submit.disabled).toBe(true)
    await user.click(await screen.findByRole('button', { name: /Đường Lê Duẩn/ }))
    expect(box.value).toBe('24 Đường Lê Duẩn, Hải Châu')
    await user.click(submit)
    await waitFor(async () => expect((await api.myPosts('resident'))[0]).toMatchObject({ address: '24 Đường Lê Duẩn, Hải Châu', lat: 16.0716 }))
  })

  it('posts from a pin on the map, and keeps the pin when the text is corrected', async () => {
    window.location.hash = '#/post/new'
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Choose on map' }))
    await user.click(screen.getByText('move map'))
    await user.click(await screen.findByText('Đường Lê Duẩn, Hải Châu').then(() => screen.getByRole('button', { name: 'Set this spot' })))
    expect(urls.at(-1)).toContain('lat=16.05&lon=108.24')
    const box = screen.getByLabelText('Pickup spot') as HTMLInputElement
    await user.type(box, ', blue gate')
    await user.click(screen.getByRole('button', { name: 'Post for free' }))
    await waitFor(async () => expect((await api.myPosts('resident'))[0]).toMatchObject({ address: 'Đường Lê Duẩn, Hải Châu, blue gate', area: 'Hải Châu', lat: 16.05, lng: 108.24 }))
  })

  it('opens the map with a reason when the position is not available, and works without an address', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 503 }))
    window.location.hash = '#/post/new'
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Use my location' }))
    expect(await screen.findByText(/Could not get your location/)).toBeTruthy()
    await screen.findByText(/No address known here/)
    await user.click(screen.getByRole('button', { name: 'Set this spot' }))
    const box = screen.getByLabelText('Pickup spot') as HTMLInputElement
    expect(box.value).toBe('16.06050, 108.21200')
    await user.clear(box)
    expect((screen.getByRole('button', { name: 'Post for free' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('opens the map around the user, unless they are already using it', async () => {
    let answer = () => {}
    const getCurrentPosition = (ok: (p: unknown) => void) => {
      answer = () => ok({ coords: { latitude: 16.048, longitude: 108.246 } })
    }
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { geolocation: { getCurrentPosition } }))
    window.location.hash = '#/map'
    const first = render(<App />)
    expect((await screen.findByTestId('fit')).textContent).toBe('null')
    act(() => answer())
    await waitFor(() => expect(screen.getByTestId('fit').textContent).toBe('[[16.048,108.246]]'))
    first.unmount()

    render(<App />)
    await userEvent.click(await screen.findByLabelText(/Search/, { selector: '.searchbar input' }))
    await act(async () => answer())
    expect(screen.getByTestId('fit').textContent).toBe('null')
  })

  it('shows road distance, and says so when agreed times beat the shortest order', async () => {
    for (const id of ['p2', 'p3']) await api.reserve('collector', id, { date: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()), time: id === 'p2' ? '18:00' : '19:00' })
    vi.stubGlobal('fetch', async (url: string) =>
      Response.json(url.includes('/trip/') ? { waypoints: [0, 2, 1, 3, 4].map((waypoint_index) => ({ waypoint_index })) } : route))
    localStorage.setItem('recircle.role', 'collector')
    window.location.hash = '#/route'
    render(<App />)
    expect(await screen.findByText('By pickup time')).toBeTruthy()
    expect(screen.getByText(/4\.3 km/)).toBeTruthy()
  })
})
