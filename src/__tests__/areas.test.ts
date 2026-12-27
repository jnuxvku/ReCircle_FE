import { expect, it } from 'vitest'
import { areaText } from '../areas'

it('writes a district in the language of the reader', () => {
  expect(areaText('Ngũ Hành Sơn Ward', 'ko')).toBe('응우하인선')
  expect(areaText('Hải Châu', 'en')).toBe('Hai Chau')
  expect(areaText('Hải Châu', 'vi')).toBe('Hải Châu')
  expect(areaText('Đà Nẵng', 'ko')).toBe('다낭')
  expect(areaText('An Hải', 'ko')).toBe('An Hải')
})
