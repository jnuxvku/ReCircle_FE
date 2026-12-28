/** What a map shows right now */
export type View = { center: [number, number]; south: number; west: number; north: number; east: number }

/** The points inside the view, the ones closest to its middle first */
export function inView<P extends { lat: number; lng: number }>(points: P[], v: View): P[] {
  const [lat, lng] = v.center
  const shrink = Math.cos((lat * Math.PI) / 180) // a degree of longitude is shorter than one of latitude
  const far = (p: P) => (p.lat - lat) ** 2 + ((p.lng - lng) * shrink) ** 2
  return points.filter((p) => p.lat >= v.south && p.lat <= v.north && p.lng >= v.west && p.lng <= v.east).sort((a, b) => far(a) - far(b))
}

/** The same order, with the posts someone has already reserved at the end */
export function openFirst<P extends { status: string }>(posts: P[]): P[] {
  return [...posts.filter((p) => p.status === 'posted'), ...posts.filter((p) => p.status !== 'posted')]
}
