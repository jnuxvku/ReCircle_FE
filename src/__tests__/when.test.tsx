import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../App'
import { api } from '../api'
import { windowOf } from '../data'
import { addDays, today } from '../logic'
import { firstWhen, isOpen } from '../when'

vi.mock('../LiveMap', async (orig) => ({ ...(await orig<typeof import('../LiveMap')>()), LiveMap: () => null }))

/** A time of day in Da Nang (UTC+7) */
const at = (time: string) => vi.setSystemTime(new Date(`2026-09-23T${time}:00+07:00`))

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  at('12:00')
  await api.reset()
  localStorage.clear()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const evening = { from: '17:00', to: '20:00' }

it('starts at the next half hour the giver offers', () => {
  expect(firstWhen({ from: '08:00', to: '21:00' })).toEqual({ date: '2026-09-23', time: '12:30' })
  expect(firstWhen(evening)).toEqual({ date: '2026-09-23', time: '17:00' })
  at('18:10')
  expect(firstWhen(evening)).toEqual({ date: '2026-09-23', time: '18:30' })
  at('21:00')
  expect(firstWhen(evening)).toEqual({ date: '2026-09-24', time: '17:00' })
})

it('takes any minute in the window that is still to come', () => {
  at('18:10')
  expect(isOpen(evening, { date: today(), time: '18:10' })).toBe(false)
  expect(isOpen(evening, { date: today(), time: '18:11' })).toBe(true)
  expect(isOpen(evening, { date: today(), time: '20:01' })).toBe(false)
  expect(isOpen(evening, { date: today(), time: '' })).toBe(false)
  expect(isOpen(evening, { date: addDays(today(), 1), time: '17:05' })).toBe(true)
})

it('keeps the hours of older posts', () => {
  expect(windowOf({ windowIdx: 1 })).toEqual({ from: '08:00', to: '11:00' })
  expect(windowOf({ windowIdx: 0, windowFrom: '09:30', windowTo: '21:00' })).toEqual({ from: '09:30', to: '21:00' })
})

it('asks for the new day and time before changing a pickup', async () => {
  const post = await api.createPost('resident', { title: 'Boxes', cat: 'recyclable', material: 'paper', qty: 1, kg: 1, windowIdx: 0, door: true, photos: [], area: 'Hải Châu', address: '1 Lê Duẩn', lat: 16.07, lng: 108.22 })
  await api.reserve('collector', post.id, { date: today(), time: '18:00' })
  window.location.hash = '#/pickups'
  const user = userEvent.setup()
  render(<App />)
  const pickup = async () => (await api.myPosts('resident'))[0].pickup

  await user.click(await screen.findByRole('button', { name: 'Change time' }))
  expect(screen.getByText('Now Today 18:00')).toBeTruthy()
  const save = screen.getByRole('button', { name: 'Change to this time' }) as HTMLButtonElement
  expect(save.disabled).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(await pickup()).toMatchObject({ date: today(), time: '18:00' })

  await user.click(screen.getByRole('button', { name: 'Change time' }))
  await user.click(screen.getByRole('button', { name: /24$/ }))
  await user.click(screen.getByRole('button', { name: '19:30' }))
  await act(() => user.click(screen.getByRole('button', { name: 'Change to this time' })))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(await pickup()).toMatchObject({ date: addDays(today(), 1), time: '19:30' })
})
