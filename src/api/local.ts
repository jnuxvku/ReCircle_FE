import { ME, co2Of, type Cat, type Impact, type Material, type Pickup, type Post, type Role, type ThanksTag } from '../data'
import type { Key } from '../i18n/en'
import { distanceM, plain, round3, roundKg, splitByEstimate, today, weeksAgo } from '../logic'
import guideItems from './guide-items.json'
import { savedLang } from '../i18n'
import { MAX_NAME, randomName } from '../nickname'
import { publicPlaces, publicRoute } from './public-maps'
import { ApiError, type Api, type ReviewItem } from './types'

/**
 * Backend that lives in this browser, for working without a server. It starts empty, like the real one.
 * It follows the same rules as ReCircle_BE; when a rule changes there, change it here too.
 */

const KEY = 'recircle.state.v4'
/** `by` on what this browser's user gave or collects; other values are the givers and collectors of sample posts. */
const ME_ID = 'me'

/** Counts such as `saves` are worked out when a post is read, never stored. */
type StoredPickup = Omit<Pickup, 'postId' | 'collector' | 'collectorPickups'> & { by: string } & { recycledAt?: string }
type StoredPost = Omit<Post, 'saves' | 'saved' | 'owner' | 'distM' | 'giver' | 'giverShares' | 'pickup'> & { by: string } & { savedBy: Role[]; pickup?: StoredPickup }
type StoredReview = ReviewItem & { correct?: boolean }
type State = { names?: Record<Role, string>; posts: StoredPost[]; reviews: StoredReview[] }

const empty = (): State => ({ posts: [], reviews: [] })

/** The sample posts and reviews of the server's /demo/samples. */
function samples(): State {
  const post = (id: string, by: string, cat: Cat, material: Material, kg: number, qty: number, minutesAgo: number, place: Pick<Post, 'area' | 'address' | 'lat' | 'lng'>, pickup?: StoredPickup): StoredPost => ({
    id, by, cat, material, kg, qty, ...place, pickup,
    titleKey: `post.${id}.title` as Key,
    descKey: `post.${id}.desc` as Key,
    createdAt: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
    windowIdx: 0, door: true, savedBy: [], photos: [],
    status: pickup ? 'reserved' : 'posted',
  })
  const reserved = (by: string, time: string): StoredPickup => ({ date: today(), time, status: 'confirmed', by })
  return {
    posts: [
      post('p1', ME_ID, 'recyclable', 'pet', 0.4, 12, 12, { area: 'Hải Châu', address: '24 Lê Duẩn, Hải Châu', lat: 16.0705, lng: 108.2125 }, reserved(ME_ID, '17:30')),
      post('p2', 'Pink Lotus 12', 'recyclable', 'cardboard', 3.2, 8, 25, { area: 'Thanh Khê', address: '112 Hàm Nghi, Thanh Khê', lat: 16.0655, lng: 108.2005 }),
      post('p3', 'Green Bamboo 35', 'recyclable', 'paper', 5, 2, 60, { area: 'Sơn Trà', address: '35 Ngô Quyền, Sơn Trà', lat: 16.069, lng: 108.234 }),
      post('p4', ME_ID, 'food', 'food', 1.5, 1, 120, { area: 'Hải Châu', address: '24 Lê Duẩn, Hải Châu', lat: 16.056, lng: 108.2060 }),
      post('p5', 'Blue Dolphin 8', 'recyclable', 'alu', 0.45, 30, 180, { area: 'Ngũ Hành Sơn', address: '8 Châu Thị Vĩnh Tế, Ngũ Hành Sơn', lat: 16.043, lng: 108.237 }, reserved('Swift Heron 41', '18:30')),
    ],
    reviews: [
      { id: 'r1', titleKey: 'admin.i1', confidence: 52, cat: 'recyclable', material: 'pet', answered: true },
      { id: 'r2', titleKey: 'admin.i2', confidence: 64, cat: 'recyclable', material: 'paper', answered: false },
      { id: 'r3', titleKey: 'admin.i3', confidence: 71, cat: 'other', material: 'other', answered: false },
    ],
  }
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as State
  } catch {
    /* unreadable or unavailable: start fresh */
  }
  return empty()
}

function save(state: State) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    try {
      // photos can exceed the storage quota; keep everything else
      localStorage.setItem(KEY, JSON.stringify({ names: state.names, posts: state.posts.map((p) => ({ ...p, photos: [] })), reviews: state.reviews.map((r) => ({ ...r, photo: undefined })) }))
    } catch {
      /* private mode: the app works, but forgets on reload */
    }
  }
}

/** 3 decimals is a grid of about 110 m. */
const approximate = (degrees: number) => Math.round(degrees * 1000) / 1000

export function localApi(): Api {
  let state = load()

  const find = (id: string) => {
    const p = state.posts.find((x) => x.id === id)
    if (!p) throw new ApiError('NOT_FOUND')
    return p
  }
  const isGiver = (p: StoredPost, role: Role) => role === 'resident' && p.by === ME_ID
  const isCollector = (p: StoredPost, role: Role) => role === 'collector' && p.pickup?.by === ME_ID
  const need = (ok: boolean, code: string) => {
    if (!ok) throw new ApiError(code)
  }
  const pickupOf = (p: StoredPost) => {
    if (!p.pickup) throw new ApiError('NOT_FOUND')
    return p.pickup
  }

  const names = () => {
    if (!state.names) {
      state.names = { resident: randomName(savedLang()), collector: randomName(savedLang()) }
      save(state)
    }
    return state.names
  }
  const nameOf = (by: string, role: Role) => (by === ME_ID ? names()[role] : by)

  const pickupView = (p: StoredPost): Pickup => {
    const { recycledAt: _, by, ...k } = pickupOf(p)
    return { ...k, postId: p.id, collector: nameOf(by, 'collector'), collectorPickups: state.posts.filter((x) => x.pickup?.status === 'completed' && x.pickup.by === by).length }
  }

  const view = (p: StoredPost, role: Role): Post => {
    const { savedBy, pickup, address, by, ...rest } = p
    const mine = isGiver(p, role)
    const collecting = isCollector(p, role)
    const exact = mine || (collecting && pickup?.status !== 'waiting')
    const near = { lat: approximate(p.lat), lng: approximate(p.lng) }
    return {
      ...rest,
      ...(!exact && near),
      address: exact ? address : undefined,
      distM: distanceM(ME, near),
      giver: nameOf(by, 'resident'),
      giverShares: state.posts.filter((x) => x.by === by).length,
      saves: savedBy.length,
      saved: savedBy.includes(role),
      owner: mine ? 'me' : 'other',
      pickup: pickup && (mine || collecting) ? pickupView(p) : undefined,
    }
  }
  const newest = (a: StoredPost, b: StoredPost) => b.createdAt.localeCompare(a.createdAt)
  const update = async <T>(fn: () => T): Promise<T> => {
    const out = fn()
    save(state)
    return out
  }
  const queue = () => {
    const items = state.reviews.filter((r) => r.correct === undefined)
    const done = state.reviews.length - items.length
    const correct = state.reviews.filter((r) => r.correct).length
    return { pending: items.length, reviewed: done, accuracy: done ? Math.round((100 * correct) / done) : null, items }
  }

  return {
    hasAccount: () => state.names !== undefined,
    wake: async () => {},
    me: async (role) => ({ name: names()[role] }),
    rename: (role, name) =>
      update(() => {
        need(name.trim() !== '' && name.trim().length <= MAX_NAME, 'INVALID_REQUEST')
        names()[role] = name.trim()
      }),
    recoveryCode: () => null,
    restore: async () => {
      throw new ApiError('NO_ACCOUNT')
    },
    // everything here belongs to this browser's user, so there is nothing to lock
    adminLocked: () => false,
    unlockAdmin: async () => {},
    async classify(_photo, hint) {
      await new Promise((r) => setTimeout(r, 700))
      if (hint === 'unsure') return { status: 'unsure', confidence: 52 }
      if (hint === 'rejected') return { status: 'rejected', reason: 'hazard' }
      return { status: 'ok', cat: 'recyclable', material: 'pet', kg: 0.4, qty: 12, confidence: 94, itemKey: 'result.item' }
    },
    feed: async (role) => state.posts.filter((p) => p.status === 'posted' || p.status === 'reserved').sort(newest).map((p) => view(p, role)),
    myPosts: async (role) => state.posts.filter((p) => isGiver(p, role)).sort(newest).map((p) => view(p, role)),
    createPost: (role, d) =>
      update(() => {
        need(role === 'resident', 'WRONG_ROLE')
        const post: StoredPost = { ...d, id: `n${Date.now()}`, by: ME_ID, createdAt: new Date().toISOString(), savedBy: [], status: 'posted' }
        state.posts.push(post)
        return view(post, role)
      }),
    favorite: (role, id, on) =>
      update(() => {
        const p = find(id)
        p.savedBy = [...p.savedBy.filter((r) => r !== role), ...(on ? [role] : [])]
        return view(p, role)
      }),
    pickups: async (role) =>
      state.posts
        .filter((p) => isCollector(p, role))
        .map((p) => ({ ...pickupView(p), post: view(p, role) }))
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
    reserve: (role, id, { date, time, message }) =>
      update(() => {
        need(role === 'collector', 'WRONG_ROLE')
        const p = find(id)
        need(p.status === 'posted', 'ALREADY_RESERVED')
        need(date >= today(), 'INVALID_DATE')
        p.pickup = { date, time, message, status: p.titleKey ? 'confirmed' : 'waiting', by: ME_ID } // nobody is behind a sample post to accept
        p.status = 'reserved'
      }),
    confirmPickup: (role, id) =>
      update(() => {
        const p = find(id)
        need(isGiver(p, role), 'NOT_YOURS')
        need(pickupOf(p).status === 'waiting', 'WRONG_STATUS')
        pickupOf(p).status = 'confirmed'
      }),
    reschedule: (role, id, { date, time }) =>
      update(() => {
        const p = find(id)
        need(isGiver(p, role) || isCollector(p, role), 'NOT_YOURS')
        need(p.status === 'reserved', 'WRONG_STATUS')
        need(date === pickupOf(p).date || date >= today(), 'INVALID_DATE')
        Object.assign(pickupOf(p), { date, time })
      }),
    cancelPickup: (role, id) =>
      update(() => {
        const p = find(id)
        need(isGiver(p, role) || isCollector(p, role), 'NOT_YOURS')
        need(p.status === 'reserved', 'WRONG_STATUS')
        p.pickup = undefined
        p.status = 'posted'
      }),
    // proof and receipt photos are records for the server only, so nothing is kept here
    completePickup: (role, id, { kg, scaleUsed, sorted }) =>
      update(() => {
        const p = find(id)
        need(isCollector(p, role), 'NOT_YOURS')
        need(pickupOf(p).status === 'confirmed', 'WRONG_STATUS')
        Object.assign(pickupOf(p), { kg, scaleUsed, sorted, status: 'completed', completedAt: new Date().toISOString() })
        p.status = 'pickedUp'
      }),
    thank: (role, id, tag: ThanksTag) =>
      update(() => {
        const p = find(id)
        need(isGiver(p, role), 'NOT_YOURS')
        need(pickupOf(p).status === 'completed', 'WRONG_STATUS')
        pickupOf(p).thanks = tag
      }),
    dropoff: (role, { scaleKg, postIds }) =>
      update(() => {
        const loads = postIds.map(find)
        need((scaleKg === undefined || scaleKg > 0) && loads.length > 0, 'INVALID_REQUEST')
        need(loads.every((p) => isCollector(p, role)), 'NOT_YOURS')
        need(loads.every((p) => p.status === 'pickedUp'), 'NOT_PICKED_UP')
        const parts = loads.map((p) => ({ p, kg: pickupOf(p).kg ?? p.kg }))
        const split = scaleKg === undefined ? parts.map((x) => ({ ...x, finalKg: x.kg })) : splitByEstimate(scaleKg, parts)
        split.forEach(({ p, finalKg }) => {
          Object.assign(pickupOf(p), { finalKg, finalCo2: round3(co2Of(p.material, finalKg)), measured: scaleKg !== undefined, recycledAt: new Date().toISOString() })
          p.status = 'recycled'
        })
      }),
    impact: async (role): Promise<Impact> => {
      const completed = state.posts.filter((p) => (isGiver(p, role) || isCollector(p, role)) && p.pickup?.status === 'completed')
      const weighed = completed.filter((p) => p.pickup?.finalKg !== undefined && p.pickup.measured !== false)
      const kgOf = (list: StoredPost[]) => list.reduce((s, p) => s + (p.pickup?.finalKg ?? p.pickup?.kg ?? p.kg), 0)
      const co2Sum = (list: StoredPost[]) => roundKg(list.reduce((s, p) => s + (p.pickup?.finalCo2 ?? co2Of(p.material, p.pickup?.kg ?? p.kg)), 0))
      const by = (m: Material) => roundKg(kgOf(completed.filter((p) => p.material === m)))
      const week = [0, 1, 2, 3, 4, 5].map((i) => roundKg(kgOf(completed.filter((p) => weeksAgo(p.pickup!.completedAt!) === 5 - i))))
      return {
        co2: co2Sum(completed),
        items: completed.length,
        kg: roundKg(kgOf(completed)),
        points: completed.length * 12,
        confirmed: completed.length > 0 && weighed.length === completed.length,
        confirmedCo2: co2Sum(weighed),
        weekly: week,
        byMaterial: { cardboard: by('cardboard'), pet: by('pet'), paper: by('paper'), alu: by('alu') },
      }
    },
    sendToReviewer: ({ confidence, photo }) =>
      update(() => {
        state.reviews.unshift({ id: `r${Date.now()}`, photo: photo ?? undefined, confidence, cat: 'other', material: 'other', answered: false })
      }),
    reviews: async () => queue(),
    decideReview: (id, { correct }) =>
      update(() => {
        const r = state.reviews.find((x) => x.id === id)
        if (!r) throw new ApiError('NOT_FOUND')
        need(r.correct === undefined, 'ALREADY_REVIEWED')
        r.correct = correct
        return queue()
      }),
    guide: async (q, lang) => {
      const needle = plain(q.trim())
      return guideItems
        .filter((g) => (needle ? Object.values(g.name).some((n) => plain(n).includes(needle)) : g.common))
        .map((g) => ({ id: g.id, cat: g.cat as Cat, material: g.material as Material, name: g.name[lang], tip: g.tip[lang] }))
    },
    places: publicPlaces,
    route: publicRoute,
    reset: () =>
      update(() => {
        state = { ...empty(), names: state.names }
      }),
    addSamples: () =>
      update(() => {
        const s = samples()
        if (!state.posts.some((p) => p.id === 'p1')) state.posts.push(...s.posts)
        if (!state.reviews.some((r) => r.id === 'r1')) state.reviews.push(...s.reviews)
      }),
  }
}
