import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { httpApi } from '../api/http'

type Call = { method: string; path: string; headers: Record<string, string> }
let calls: Call[]
let known: string[]

/** Answers like the server's account rules. */
beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  calls = []
  known = []
  vi.stubGlobal('fetch', async (url: string, init: { method: string; headers: Record<string, string> }) => {
    const path = url.replace('http://be', '')
    calls.push({ method: init.method, path, headers: init.headers })
    const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
    if (path === '/accounts') {
      known.push(`AAAAA-AAAAA-AAAAA-AAAA${known.length}`)
      return reply(201, { key: known.at(-1) })
    }
    if (path.startsWith('/admin')) return init.headers['X-Admin-Password'] === '%EB%8B%A4%EB%82%AD' ? reply(200, { items: [] }) : reply(403, { code: 'ADMIN_ONLY' })
    return known.includes((init.headers.Authorization ?? '').slice(7)) ? reply(200, []) : reply(401, { code: 'NO_ACCOUNT' })
  })
})
afterEach(() => vi.unstubAllGlobals())
const created = () => calls.filter((c) => c.path === '/accounts').length

it('creates one account for calls made at the same time, and keeps it', async () => {
  const api = httpApi('http://be')
  expect(api.hasAccount()).toBe(false)
  await Promise.all([api.feed('resident'), api.myPosts('resident'), api.me('resident')])
  await httpApi('http://be').feed('collector')
  expect(created()).toBe(1)
  expect(api.recoveryCode()).toBe('AAAAA-AAAAA-AAAAA-AAAA0')
})

it('goes on with a new account when the server lost the old one', async () => {
  localStorage.setItem('recircle.key', 'OLD')
  const api = httpApi('http://be')
  await Promise.all([api.feed('resident'), api.myPosts('resident')])
  expect(created()).toBe(1)
  expect(api.recoveryCode()).toBe(known[0])
})

it('restores an account however the code is typed, and keeps the current one when it is wrong', async () => {
  const api = httpApi('http://be')
  await api.feed('resident')
  known.push('BBBBB-BBBBB-BBBBB-BBBBB')
  for (const wrong of ['', '한글', 'CCCCC-CCCCC-CCCCC-CCCCC']) await expect(api.restore(wrong)).rejects.toMatchObject({ code: 'NO_ACCOUNT' })
  expect(api.recoveryCode()).toBe(known[0])
  await api.restore(' bbbbbbbbbb bbbbbbbbbb ')
  expect(api.recoveryCode()).toBe('BBBBB-BBBBB-BBBBB-BBBBB')
  expect(created()).toBe(1)
})

it('keeps the admin password only when it is right', async () => {
  const api = httpApi('http://be')
  await expect(api.unlockAdmin('guess')).rejects.toMatchObject({ code: 'ADMIN_ONLY' })
  expect(api.adminLocked()).toBe(true)
  await api.unlockAdmin('다낭')
  expect(api.adminLocked()).toBe(false)
  await api.feed('resident')
  expect(calls.at(-1)?.headers).not.toHaveProperty('X-Admin-Password')
})

it('searches places from the phone, and asks the server only when that fails', async () => {
  const asked: string[] = []
  let photonUp = true
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(new URL(url).host)
    if (url.includes('photon')) {
      return photonUp ? Response.json({ features: [{ properties: { name: 'Cosmos', district: 'Ngũ Hành Sơn' }, geometry: { coordinates: [108.2466, 16.0481] } }] }) : new Response('', { status: 403 })
    }
    return Response.json(url.endsWith('/accounts') ? { key: 'K' } : [{ name: 'From the server', area: 'Đà Nẵng', lat: 16, lng: 108.2 }])
  })
  const api = httpApi('http://be')
  expect((await api.places('Cosmos'))[0].name).toBe('Cosmos')
  expect(asked).toEqual(['photon.komoot.io'])
  photonUp = false
  expect((await api.places('Cosmos'))[0].name).toBe('From the server')
})
