import type { PickupWithPost, Post, Role } from '../data'
import { savedLang } from '../i18n'
import { randomName } from '../nickname'
import { publicPlaces } from './public-maps'
import { ApiError, type Api, type Place, type ReviewQueue } from './types'

const KEY = 'recircle.key'
const ADMIN = 'recircle.admin'

/** A stored text that still works, until the page closes, when the browser refuses storage. */
function slot(storage: () => Storage, name: string) {
  let memory: string | null = null
  return {
    get(): string | null {
      try {
        return storage().getItem(name) ?? memory
      } catch {
        return memory
      }
    },
    set(value: string | null) {
      memory = value
      try {
        if (value === null) storage().removeItem(name)
        else storage().setItem(name, value)
      } catch {
        /* private mode */
      }
    },
  }
}

/** Talks to ReCircle_BE. */
export function httpApi(base: string): Api {
  const key = slot(() => localStorage, KEY)
  const admin = slot(() => sessionStorage, ADMIN)
  let creating: Promise<string> | null = null

  /** This device's key. The first call that needs one creates the account; calls made meanwhile wait for the same one. */
  function account(): Promise<string> {
    const saved = key.get()
    if (saved) return Promise.resolve(saved)
    creating ??= send<{ key: string }>('POST', '/accounts', { body: { resident: randomName(savedLang()), collector: randomName(savedLang()) } })
      .then((made) => {
        key.set(made.key)
        return made.key
      })
      .finally(() => {
        creating = null
      })
    return creating
  }

  async function call<T>(method: string, path: string, opts: { role?: Role; body?: unknown; admin?: boolean } = {}): Promise<T> {
    if (!opts.role) return send(method, path, opts)
    const mine = await account()
    try {
      return await send(method, path, { ...opts, key: mine })
    } catch (e) {
      if (!(e instanceof ApiError) || e.code !== 'NO_ACCOUNT') throw e
      // the server's data was replaced, so this account is gone: go on with a new one
      if (key.get() === mine) key.set(null)
      return send(method, path, { ...opts, key: await account() })
    }
  }

  async function send<T>(method: string, path: string, opts: { role?: Role; key?: string; body?: unknown; admin?: boolean } = {}): Promise<T> {
    const password = opts.admin ? admin.get() : null
    let res: Response
    try {
      res = await fetch(base + path, {
        method,
        headers: {
          ...(opts.role && { 'X-Role': opts.role }),
          ...(opts.key && { Authorization: `Bearer ${opts.key}` }),
          ...(password !== null && { 'X-Admin-Password': encodeURIComponent(password) }),
          ...(opts.body !== undefined && { 'Content-Type': 'application/json' }),
        },
        body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
        signal: AbortSignal.timeout(30_000),
      })
    } catch {
      throw new ApiError('NETWORK')
    }
    const text = await res.text()
    let data: unknown
    try {
      data = text ? JSON.parse(text) : undefined
    } catch {
      throw new ApiError('UNKNOWN')
    }
    if (!res.ok) {
      const code = (data as { code?: string } | undefined)?.code ?? 'UNKNOWN'
      if (code === 'ADMIN_ONLY') admin.set(null)
      throw new ApiError(code)
    }
    return data as T
  }

  // The server sends photo paths; the app needs full URLs
  const withPhotos = (p: Post): Post => ({ ...p, photos: p.photos.map((x) => base + x) })
  const at = (id: string) => encodeURIComponent(id)

  return {
    hasAccount: () => key.get() !== null,
    wake: () => send('GET', '/guide/items'),
    me: (role) => call('GET', '/me', { role }),
    rename: (role, name) => call('PATCH', '/me', { role, body: { name } }),
    recoveryCode: () => key.get(),
    restore: async (typed) => {
      const code = typed.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/(.{5})(?=.)/g, '$1-')
      if (code.length !== 23) throw new ApiError('NO_ACCOUNT')
      await send('GET', '/me', { role: 'resident', key: code })
      key.set(code)
    },
    adminLocked: () => admin.get() === null,
    unlockAdmin: async (password) => {
      admin.set(password)
      try {
        await send('GET', '/admin/reviews', { admin: true })
      } catch (e) {
        admin.set(null)
        throw e
      }
    },
    classify: (image, hint) => call('POST', '/classify', { body: { image, hint } }),
    feed: async (role) => (await call<Post[]>('GET', '/posts', { role })).map(withPhotos),
    myPosts: async (role) => (await call<Post[]>('GET', '/posts/mine', { role })).map(withPhotos),
    createPost: async (role, body) => withPhotos(await call<Post>('POST', '/posts', { role, body })),
    favorite: async (role, id, on) => withPhotos(await call<Post>(on ? 'POST' : 'DELETE', `/posts/${at(id)}/favorite`, { role })),
    pickups: async (role) =>
      role === 'collector' ? (await call<PickupWithPost[]>('GET', '/pickups', { role })).map((p) => ({ ...p, post: withPhotos(p.post) })) : [],
    reserve: (role, id, body) => call('POST', `/posts/${at(id)}/reserve`, { role, body }),
    confirmPickup: (role, id) => call('POST', `/pickups/${at(id)}/confirm`, { role }),
    reschedule: (role, id, time) => call('PATCH', `/pickups/${at(id)}`, { role, body: { time } }),
    cancelPickup: (role, id) => call('DELETE', `/pickups/${at(id)}`, { role }),
    completePickup: (role, id, body) => call('POST', `/pickups/${at(id)}/complete`, { role, body }),
    thank: (role, id, tag) => call('POST', `/pickups/${at(id)}/thanks`, { role, body: { tag } }),
    dropoff: (role, body) => call('POST', '/dropoffs', { role, body }),
    impact: (role) => call('GET', '/impact', { role }),
    sendToReviewer: (body) => call('POST', '/reviews', { body }),
    reviews: async () => reviewPhotos(await call<ReviewQueue>('GET', '/admin/reviews', { admin: true })),
    decideReview: async (id, body) => reviewPhotos(await call<ReviewQueue>('POST', `/admin/reviews/${at(id)}`, { body, admin: true })),
    guide: (q, lang) => call('GET', `/guide/items?${new URLSearchParams({ q, lang })}`),
    // From the phone first: Photon turns the hosted server away, and the server's other source knows few places
    places: (q) => publicPlaces(q).catch(() => call<Place[]>('GET', `/places?${new URLSearchParams({ q })}`)),
    route: (points, optimize) => call('POST', '/route', { body: { points, optimize } }),
    reset: () => call('POST', '/demo/reset', { admin: true }),
    addSamples: () => call('POST', '/demo/samples', { role: 'resident', admin: true }),
  }

  function reviewPhotos(queue: ReviewQueue): ReviewQueue {
    return { ...queue, items: queue.items.map((i) => ({ ...i, photo: i.photo && base + i.photo })) }
  }
}
