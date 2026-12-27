import { expect, it } from 'vitest'
import { nameIn, randomName } from '../nickname'

it('shows a generated nickname in the reader\'s language', () => {
  expect(nameIn('en', '즐거운 돌고래 10')).toBe('Happy Dolphin 10')
  expect(nameIn('vi', '즐거운 돌고래 10')).toBe('Cá Heo Tươi 10')
  expect(nameIn('ko', 'Cò Tốt Bụng 35')).toBe('다정한 왜가리 35')
})

it('gets every generated name back after a trip through another language', () => {
  for (const from of ['en', 'vi', 'ko'] as const) for (const to of ['en', 'vi', 'ko'] as const) for (let i = 0; i < 100; i++) {
    const name = randomName(from)
    expect(nameIn(from, nameIn(to, name))).toBe(name)
  }
})

it('leaves a typed nickname alone', () => {
  for (const name of ['이슬', '즐거운 돌고래', 'Happy Dolphin 100', 'Green 27', '']) expect(nameIn('en', name)).toBe(name)
})
