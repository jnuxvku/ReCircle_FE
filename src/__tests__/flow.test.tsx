import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { api, type ClassifyResult, type Guess } from '../api'
import type { Cat } from '../data'
import { today } from '../logic'

// Leaflet needs a real layout engine; the map is covered by browser checks instead.
vi.mock('../LiveMap', async (orig) => ({ ...(await orig<typeof import('../LiveMap')>()), LiveMap: () => null }))

beforeEach(async () => {
  await api.reset()
  await api.addSamples()
  localStorage.clear()
  window.location.hash = '#/'
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('app flow', () => {
  it('opens on an empty feed, and deletes only after a second tap', async () => {
    window.location.hash = '#/admin'
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByText('Delete all data'))
    expect(await api.feed('resident')).toHaveLength(5)
    await user.click(screen.getByText('Cancel'))
    expect(await api.feed('resident')).toHaveLength(5)
    cleanup()
    await api.reset()
    window.location.hash = '#/home'
    render(<App />)
    expect(await screen.findByText(/No posts yet/)).toBeTruthy()
  })

  it('skips the start screen for someone who already has an account', async () => {
    vi.spyOn(api, 'hasAccount').mockReturnValue(true)
    render(<App />)
    await waitFor(() => expect(window.location.hash).toBe('#/home'))
    expect(screen.queryByText('Get started')).toBeNull()
    cleanup()
    localStorage.setItem('recircle.role', 'collector')
    window.location.hash = '#/'
    render(<App />)
    await waitFor(() => expect(window.location.hash).toBe('#/map'))
  })

  it('goes from the role picker straight to the home feed', async () => {
    vi.spyOn(api, 'hasAccount').mockReturnValue(false) // a new device
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByText('Get started'))
    await waitFor(() => expect(window.location.hash).toBe('#/home'))
    expect((await screen.findAllByText('12 PET bottles, rinsed')).length).toBeGreaterThan(0)
  })

  it('toggles a favorite and keeps the count in sync', async () => {
    window.location.hash = '#/home'
    const user = userEvent.setup()
    render(<App />)
    const row = (await screen.findAllByText('12 PET bottles, rinsed'))[0].closest('.post-row') as HTMLElement
    const heart = within(row).getByRole('button', { name: 'Save' })
    expect(heart.textContent).toContain('0')
    await user.click(heart)
    await waitFor(() => expect(heart.textContent).toContain('1'))
    expect(window.location.hash).toBe('#/home')
  })

  it('switches the interface language', async () => {
    vi.spyOn(api, 'hasAccount').mockReturnValue(false) // a new device
    const user = userEvent.setup()
    render(<App />)
    await user.click((await screen.findAllByRole('button', { name: /language/i }))[0])
    await user.click(await screen.findByText('한국어'))
    expect(await screen.findByText('시작하기')).toBeTruthy()
  })

  it('shows the follow-up answer on the result screen, not the sample bottle', async () => {
    window.location.hash = '#/unsure'
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByText('Still has food or drink inside'))
    await user.click(screen.getByText('Confirm'))
    expect(await screen.findByRole('heading', { name: 'Leftover food or drink' })).toBeTruthy()
    expect(screen.queryByText('94%')).toBeNull()
  })

  const guess = (cat: Cat, confidence: number, en: string, ko: string): Guess => ({ cat, material: 'other', kg: 0.03, confidence, names: { en, vi: en, ko } })
  const snap = async (r: ClassifyResult) => {
    vi.spyOn(api, 'classify').mockResolvedValue(r)
    window.location.hash = '#/snap'
    render(<App />)
    await screen.findByRole('button', { name: 'Shutter' })
    fireEvent.keyDown(window, { key: '1' })
  }

  it('names the item in the chosen language, and the weight follows the count', async () => {
    localStorage.setItem('recircle.lang', 'ko')
    const user = userEvent.setup()
    await snap({ status: 'ok', cat: 'recyclable', material: 'pet', kg: 0.03, confidence: 88, names: { en: 'Drink bottle', vi: 'Chai nước uống', ko: '음료수병' } })
    expect(await screen.findByRole('heading', { name: '음료수병' })).toBeTruthy()
    await user.click(screen.getByText('다음: 게시글 쓰기'))
    expect(((await screen.findByLabelText('제목')) as HTMLInputElement).value).toBe('음료수병')
    const [qty, kg] = ['수량', '무게'].map((x) => screen.getByLabelText(new RegExp(x)) as HTMLInputElement)
    await user.clear(qty)
    await user.type(qty, '12')
    expect(kg.value).toBe('0.36')
    await user.clear(kg)
    await user.type(kg, '1')
    await user.type(qty, '0')
    expect(kg.value).toBe('1')
  })

  it("offers the AI's own guesses when it is unsure, and stops at a hazardous answer", async () => {
    const user = userEvent.setup()
    await snap({ status: 'unsure', confidence: 41, guesses: [guess('other', 41, 'Sticky tape', '테이프'), guess('hazard', 30, 'Batteries', '건전지')] })
    expect(await screen.findByText('AI is only 41% sure')).toBeTruthy()
    expect(screen.queryByText('Clean plastic cup')).toBeNull()
    await user.click(screen.getByText('Batteries'))
    await user.click(screen.getByText('Confirm'))
    expect(await screen.findByText('Not for collector pickup')).toBeTruthy()
    expect(screen.queryByText('91%')).toBeNull()
    await user.click(screen.getByText('This result is wrong'))
    const again = await screen.findByText('Sticky tape')
    expect(screen.queryByText('Batteries')).toBeNull()
    await user.click(again)
    await user.click(screen.getByText('Confirm'))
    expect(await screen.findByRole('heading', { name: 'Sticky tape' })).toBeTruthy()
  })

  it('keeps the decimal point in the scale weight', async () => {
    await api.completePickup('collector', 'p1', { kg: 3, scaleUsed: false, sorted: 'yes' })
    localStorage.setItem('recircle.role', 'collector')
    window.location.hash = '#/dropoff'
    const user = userEvent.setup()
    render(<App />)
    const input = (await screen.findByLabelText("1. Dealer's scale reading (optional)")) as HTMLInputElement
    expect(input.placeholder).toBe('3') // the collector's 3 kg, not the first estimate
    expect(screen.getByRole('button', { name: 'Finish with the estimates' })).toBeTruthy()
    await user.type(input, '10.5')
    expect(input.value).toBe('10.5')
    expect(screen.getByRole('button', { name: 'Confirm drop-off' })).toBeTruthy()
  })

  it('brings a request to the resident, who accepts it', async () => {
    const { id } = await api.createPost('resident', { title: 'Jars', cat: 'recyclable', material: 'other', kg: 1, qty: 3, windowIdx: 0, door: true, photos: [], area: 'Hải Châu', address: '1 Lê Duẩn', lat: 16.07, lng: 108.2 })
    await api.reserve('collector', id, { date: today(), time: '18:00' })
    window.location.hash = '#/home'
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByText('Pickup requests to accept: 1'))
    await user.click(await screen.findByText('Accept this pickup'))
    await waitFor(() => expect(screen.queryByText('Accept this pickup')).toBeNull())
    expect((await api.pickups('collector')).find((p) => p.postId === id)?.status).toBe('confirmed')
  })

  it('switches the role on the home and account pages', async () => {
    window.location.hash = '#/home'
    const user = userEvent.setup()
    render(<App />)
    const collector = await screen.findByRole('button', { name: 'Collector · pick up' })
    expect(collector.getAttribute('aria-pressed')).toBe('false')
    await user.click(collector)
    expect(collector.getAttribute('aria-pressed')).toBe('true')
    await user.click(screen.getAllByRole('button', { name: 'My account · Collector' })[0])
    await user.click(await screen.findByRole('button', { name: /I have recyclables to give away/ }))
    expect((await screen.findAllByRole('button', { name: 'My account · Resident' })).length).toBeGreaterThan(0)
  })

  it('says so when reserving turns a resident into a collector', async () => {
    window.location.hash = '#/reserve/p2'
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByText('Request pickup'))
    expect(await screen.findByText('You are now in collector mode.')).toBeTruthy()
  })

  it('reserves the chosen day', async () => {
    window.location.hash = '#/reserve/p2'
    const user = userEvent.setup()
    const { container } = render(<App />)
    await screen.findByText('Pick a day')
    await user.click(container.querySelectorAll('.day')[2])
    await user.click(screen.getByText('Request pickup'))
    expect(await screen.findByText('Upcoming · 1')).toBeTruthy()
  })
})
