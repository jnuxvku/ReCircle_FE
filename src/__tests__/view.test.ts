import { expect, it } from 'vitest'
import { inView, openFirst } from '../view'

it('keeps what the map shows, closest to the middle first', () => {
  const at = (id: string, lat: number, lng: number) => ({ id, lat, lng })
  const points = [at('edge', 16.009, 108.2), at('outside', 16.2, 108.2), at('middle', 16.001, 108.201)]
  const view = (lat: number) => ({ center: [lat, 108.2] as [number, number], south: lat - 0.01, north: lat + 0.01, west: 108.19, east: 108.21 })
  expect(inView(points, view(16)).map((p) => p.id)).toEqual(['middle', 'edge'])
  expect(inView(points, view(16.2)).map((p) => p.id)).toEqual(['outside'])
  expect(inView(points, view(17))).toEqual([])
})

it('puts reserved posts last and keeps the order otherwise', () => {
  const post = (id: string, status: string) => ({ id, status })
  expect(openFirst([post('a', 'reserved'), post('b', 'posted'), post('c', 'reserved'), post('d', 'posted')]).map((p) => p.id)).toEqual(['b', 'd', 'a', 'c'])
})
