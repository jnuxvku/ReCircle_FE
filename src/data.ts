import type { Lang } from './i18n'
import type { Key } from './i18n/en'

export type Role = 'resident' | 'collector'
export type Cat = 'recyclable' | 'food' | 'other' | 'hazard'
export type Material = 'pet' | 'cardboard' | 'paper' | 'alu' | 'food' | 'other'
export type Status = 'posted' | 'reserved' | 'pickedUp' | 'recycled'
export type Sorted = 'yes' | 'partly' | 'no'
export type ThanksTag = 'onTime' | 'friendly' | 'careful'

/** A post as the current role may see it. `address` and `pickup` are missing when they are not theirs to see. */
export type Post = {
  id: string
  titleKey?: Key
  title?: string
  /** the title in every language, when it is a name the AI gives */
  titleNames?: Record<Lang, string>
  descKey?: Key
  desc?: string
  area: string
  address?: string
  lat: number
  lng: number
  distM: number
  createdAt: string
  cat: Cat
  material: Material
  kg: number
  qty: number
  windowIdx: number
  /** HH:mm; older posts have only `windowIdx` */
  windowFrom?: string
  windowTo?: string
  door: boolean
  saves: number
  saved: boolean
  giver: string
  giverShares: number
  owner: 'me' | 'other'
  status: Status
  photos: string[]
  pickup?: Pickup
}

export type Pickup = {
  postId: string
  /** YYYY-MM-DD, Da Nang time */
  date: string
  time: string
  /** waiting: the giver still has to accept, and the address is hidden until then */
  status: 'waiting' | 'confirmed' | 'completed'
  message?: string
  collector: string
  collectorPickups: number
  /** the collector's weight */
  kg?: number
  scaleUsed?: boolean
  sorted?: Sorted
  completedAt?: string
  thanks?: ThanksTag
  /** set once at the scrap dealer */
  finalKg?: number
  finalCo2?: number
  /** set with finalKg; false when nobody weighed the load and it is still the estimate */
  measured?: boolean
}
export type PickupWithPost = Pickup & { post: Post }

export type Impact = {
  co2: number
  items: number
  kg: number
  points: number
  confirmed: boolean
  confirmedCo2: number
  weekly: number[]
  byMaterial: Record<'cardboard' | 'pet' | 'paper' | 'alu', number>
}

/**
 * kg CO2e avoided per kg recycled (food: composted) instead of landfilled, from EPA WARM v16. US averages.
 * The sums behind them are in the backend's Material.java. `other` mixes many materials, so nothing is claimed.
 */
export const FACTOR: Record<Material, number> = { pet: 1.17, cardboard: 3.66, paper: 3.99, alu: 10.09, food: 0.72, other: 0 }

export const co2Of = (material: Material, kg: number) => kg * FACTOR[material]
export { round1, roundKg } from './logic'

/** Where "you are here" is on the map. */
export const ME = { lat: 16.064, lng: 108.2085 }

export const DROPOFFS = [
  { id: 'd1', nameKey: 'guide.d1' as Key, subKey: 'guide.d1s' as Key, lat: 16.0695, lng: 108.2106 },
  { id: 'd2', nameKey: 'guide.d2' as Key, subKey: 'guide.d2s' as Key, lat: 16.064, lng: 108.1954 },
]

/** The hours of every day in which a giver takes pickups */
export type Window = { from: string; to: string }
export const DEFAULT_WINDOW: Window = { from: '08:00', to: '21:00' }
/** What older posts offered; they only have a `windowIdx` */
const OLD_WINDOWS: Window[] = [{ from: '17:00', to: '20:00' }, { from: '08:00', to: '11:00' }, { from: '09:00', to: '20:00' }]
export const windowOf = (p: Pick<Post, 'windowIdx' | 'windowFrom' | 'windowTo'>): Window =>
  p.windowFrom && p.windowTo ? { from: p.windowFrom, to: p.windowTo } : OLD_WINDOWS[p.windowIdx] ?? DEFAULT_WINDOW

/** Every half hour from one time to another, both included */
export function halfHours(from: string, to: string): string[] {
  const out: string[] = []
  const min = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3))
  for (let m = Math.ceil(min(from) / 30) * 30; m <= min(to); m += 30) out.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`)
  return out
}
