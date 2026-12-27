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

/** Pickup windows a giver can offer, and the times a collector can pick in each. */
export const WINDOWS: { key: Key; hours: string; slots: string[] }[] = [
  { key: 'write.window1', hours: '17:00 – 20:00', slots: ['17:00', '17:30', '18:00', '18:30', '19:00', '19:30'] },
  { key: 'write.window2', hours: '08:00 – 11:00', slots: ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30'] },
  { key: 'write.window3', hours: '09:00 – 20:00', slots: ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00'] },
]
