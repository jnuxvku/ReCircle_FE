import type { Key } from '../i18n/en'
import type { Lang } from '../i18n'
import type { Cat, Impact, Material, PickupWithPost, Post, Role, Sorted, ThanksTag } from '../data'

export type ClassifyHint = 'ok' | 'unsure' | 'rejected'
export type Names = Record<Lang, string>
/** One thing the photo may show. `kg` is what one of them typically weighs */
export type Guess = { cat: Cat; material: Material; kg: number; confidence: number; names: Names }
/** `names` and `guesses` (most likely first) come with real results, `itemKey` with sample ones */
export type ClassifyResult =
  | { status: 'ok'; cat: Cat; material: Material; kg: number; qty?: number; confidence: number; itemKey?: Key; item?: string; names?: Names; guesses?: Guess[] }
  | { status: 'unsure'; confidence: number; guesses?: Guess[] }
  | { status: 'rejected'; reason: 'hazard' | 'not-recyclable'; confidence?: number; names?: Names; guesses?: Guess[] }

export type NewPost = {
  title: string
  cat: Cat
  material: Material
  kg: number
  qty: number
  /** kept for servers that do not know `windowFrom` and `windowTo` yet */
  windowIdx: number
  windowFrom?: string
  windowTo?: string
  door: boolean
  area: string
  address: string
  lat: number
  lng: number
  photos: string[]
}

export type ReviewItem = { id: string; titleKey?: Key; photo?: string; confidence: number; cat: Cat; material: Material; answered: boolean }
export type ReviewQueue = { pending: number; reviewed: number; /** percent; null before the first review */ accuracy: number | null; items: ReviewItem[] }
export type LatLng = [number, number]
export type Place = { name: string; area: string; lat: number; lng: number }
/** `order` holds indexes into the points that were asked for; `line` follows the roads. */
export type Route = { order: number[]; km: number; min: number; line: LatLng[] }
export type GuideItem = { id: string; cat: Cat; material: Material; name: string; tip: string }

/**
 * Everything the screens need from a backend. There are two: `http.ts` (the real server) and
 * `local.ts` (data kept in this browser). Both follow the same rules, so a screen never
 * needs to know which one it is talking to. See docs/API.md.
 */
export interface Api {
  /** false until the first call that needs an account; that call creates one, without asking anything */
  hasAccount(): boolean
  /** gets a sleeping server going, without needing an account */
  wake(): Promise<unknown>
  me(role: Role): Promise<{ name: string }>
  rename(role: Role, name: string): Promise<unknown>
  /** moves the account to another device; null when the data only lives in this browser */
  recoveryCode(): string | null
  restore(code: string): Promise<unknown>
  /** the admin calls (reviews, reset, addSamples) need the team's password first */
  adminLocked(): boolean
  unlockAdmin(password: string): Promise<unknown>
  classify(photo: string | null, hint: ClassifyHint): Promise<ClassifyResult>
  /** posted and reserved posts */
  feed(role: Role): Promise<Post[]>
  myPosts(role: Role): Promise<Post[]>
  createPost(role: Role, post: NewPost): Promise<Post>
  favorite(role: Role, postId: string, on: boolean): Promise<Post>
  /** the collector's pickups; empty for residents */
  pickups(role: Role): Promise<PickupWithPost[]>
  reserve(role: Role, postId: string, body: { date: string; time: string; message?: string }): Promise<unknown>
  confirmPickup(role: Role, postId: string): Promise<unknown>
  reschedule(role: Role, postId: string, when: { date: string; time: string }): Promise<unknown>
  cancelPickup(role: Role, postId: string): Promise<unknown>
  completePickup(role: Role, postId: string, body: { kg: number; scaleUsed: boolean; sorted: Sorted; photos?: string[] }): Promise<unknown>
  thank(role: Role, postId: string, tag: ThanksTag): Promise<unknown>
  dropoff(role: Role, body: { /** left out when nothing was weighed */ scaleKg?: number; postIds: string[]; receipt?: string }): Promise<unknown>
  impact(role: Role): Promise<Impact>
  sendToReviewer(body: { confidence: number; photo: string | null }): Promise<unknown>
  reviews(): Promise<ReviewQueue>
  decideReview(id: string, body: { correct: boolean; label?: Cat }): Promise<ReviewQueue>
  guide(q: string, lang: Lang): Promise<GuideItem[]>
  /** places in and around Da Nang */
  places(q: string): Promise<Place[]>
  /** road route; the first and last points stay in place, `optimize` reorders those between */
  route(points: LatLng[], optimize: boolean): Promise<Route>
  /** deletes everything, for everyone */
  reset(): Promise<unknown>
  /** adds sample posts and reviews, for a presentation */
  addSamples(): Promise<unknown>
}

/** `code` is one of the server's error codes, or NETWORK when it could not be reached. */
export class ApiError extends Error {
  code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

