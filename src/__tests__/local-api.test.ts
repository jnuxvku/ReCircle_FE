import { beforeEach, describe, expect, it } from 'vitest'
import { localApi } from '../api/local'
import type { Api } from '../api'
import { addDays, today } from '../logic'

// The same rules are tested on the server in ReCircle_BE.
let api: Api
const done = { kg: 2, scaleUsed: false, sorted: 'yes' } as const
const newPost = (door: boolean) => ({ title: 'Bottles', cat: 'recyclable' as const, material: 'pet' as const, kg: 2, qty: 5, windowIdx: 1, door, photos: [], area: 'Hải Châu', address: 'Lê Duẩn St, Hải Châu', lat: 16.0713, lng: 108.215 })

beforeEach(async () => {
  localStorage.clear()
  api = localApi()
  await api.addSamples()
})

describe('local backend', () => {
  it('starts empty and at zero', async () => {
    await api.reset()
    expect(await api.feed('collector')).toEqual([])
    expect(await api.impact('resident')).toEqual({ co2: 0, items: 0, kg: 0, points: 0, confirmed: false, confirmedCo2: 0, weekly: [0, 0, 0, 0, 0, 0], byMaterial: { cardboard: 0, pet: 0, paper: 0, alu: 0 } })
    expect(await api.reviews()).toEqual({ pending: 0, reviewed: 0, accuracy: null, items: [] })
  })

  it('adds the samples once and keeps real posts', async () => {
    const { id } = await api.createPost('resident', newPost(true))
    await api.addSamples()
    const feed = await api.feed('resident')
    expect(feed).toHaveLength(6)
    expect(feed.find((p) => p.id === id)).toMatchObject({ saves: 0, giverShares: 3 })
  })

  it('counts pickups from completed ones', async () => {
    expect((await api.pickups('collector'))[0].collectorPickups).toBe(0)
    await api.completePickup('collector', 'p1', done)
    expect((await api.pickups('collector'))[0].collectorPickups).toBe(1)
  })

  it('shows a new post to the collector without the exact address', async () => {
    const { id } = await api.createPost('resident', newPost(true))
    const seen = (await api.feed('collector')).find((p) => p.id === id)
    expect(seen).toMatchObject({ owner: 'other', status: 'posted', windowIdx: 1 })
    expect(seen?.address).toBeUndefined()
  })

  it('runs a post through to recycled, for both sides', async () => {
    await api.completePickup('collector', 'p1', done)
    expect((await api.feed('collector')).some((p) => p.id === 'p1')).toBe(false)
    await api.dropoff('collector', { scaleKg: 2, postIds: ['p1'] })
    expect((await api.myPosts('resident')).find((p) => p.id === 'p1')?.status).toBe('recycled')
    expect(await api.impact('resident')).toMatchObject({ co2: 2.3, kg: 2, items: 1, points: 12, confirmed: true, weekly: [0, 0, 0, 0, 0, 2], byMaterial: { pet: 2, paper: 0 } })
  })

  it('does not change confirmed CO2e when a new pickup starts', async () => {
    await api.completePickup('collector', 'p1', done)
    await api.dropoff('collector', { scaleKg: 2, postIds: ['p1'] })
    await api.reserve('collector', 'p3', { date: today(), time: '18:00' })
    expect((await api.impact('collector')).co2).toBe(2.3)
  })

  it('counts the estimate at once, and keeps it when nothing is weighed', async () => {
    await api.completePickup('collector', 'p1', { ...done, kg: 0.025 })
    const estimate = { co2: 0.029, kg: 0.025, items: 1, points: 12, confirmed: false, confirmedCo2: 0 }
    expect(await api.impact('resident')).toMatchObject(estimate)
    await api.dropoff('collector', { postIds: ['p1'] })
    expect((await api.myPosts('resident')).find((p) => p.id === 'p1')).toMatchObject({ status: 'recycled', pickup: { finalKg: 0.025, measured: false } })
    expect(await api.impact('resident')).toMatchObject(estimate)
  })

  it('keeps the day and refuses a second reservation', async () => {
    const date = addDays(today(), 2)
    await api.reserve('collector', 'p2', { date, time: '18:30', message: 'Hi' })
    expect((await api.pickups('collector')).find((p) => p.postId === 'p2')).toMatchObject({ date, time: '18:30', message: 'Hi' })
    await expect(api.reserve('collector', 'p2', { date, time: '18:30' })).rejects.toMatchObject({ code: 'ALREADY_RESERVED' })
  })

  it.each([true, false])('hides the address until the giver accepts (left at the door: %s)', async (door) => {
    const { id } = await api.createPost('resident', newPost(door))
    const seen = async () => (await api.feed('collector')).find((p) => p.id === id)
    await api.reserve('collector', id, { date: today(), time: '09:00' })
    await expect(api.completePickup('collector', id, done)).rejects.toMatchObject({ code: 'WRONG_STATUS' })
    expect((await seen())?.address).toBeUndefined()
    expect((await seen())?.lat).toBe(16.071)
    await api.confirmPickup('resident', id)
    expect(await seen()).toMatchObject({ address: 'Lê Duẩn St, Hải Châu', lat: 16.0713 })
    await api.completePickup('collector', id, done)
  })

  it('finds every item on the "often confusing" chips, in each language', async () => {
    const names = { en: ['Foam boxes', 'Plastic bags', 'Cups & straws', 'Crab shells', 'Coconut shells', 'Greasy paper', 'Batteries', 'Diapers & masks'], vi: ['vo dua', 'Tã & khẩu trang'], ko: ['게 껍데기'] }
    for (const [lang, list] of Object.entries(names)) for (const q of list) expect(await api.guide(q, lang as 'en'), q).toHaveLength(1)
  })

  it('shows a new nickname on old posts, and keeps it when the data is deleted', async () => {
    const { id } = await api.createPost('resident', newPost(true))
    await api.rename('resident', ' Tester ')
    expect((await api.feed('collector')).find((p) => p.id === id)?.giver).toBe('Tester')
    await expect(api.rename('resident', ' ')).rejects.toMatchObject({ code: 'INVALID_REQUEST' })
    await api.reset()
    expect(await api.me('resident')).toEqual({ name: 'Tester' })
    expect((await api.me('collector')).name).not.toBe('Tester')
  })

  it('remembers its state', async () => {
    await api.decideReview('r2', { correct: false, label: 'other' })
    expect(await localApi().reviews()).toMatchObject({ pending: 2, reviewed: 1, accuracy: 0 })
  })
})
