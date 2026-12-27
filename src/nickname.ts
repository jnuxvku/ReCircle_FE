import type { Lang } from './i18n'

const WORDS: Record<Lang, { traits: string[]; animals: string[] }> = {
  en: { traits: ['Green', 'Quick', 'Kind', 'Sunny', 'Calm', 'Brave', 'Happy', 'Bright'], animals: ['Turtle', 'Heron', 'Crab', 'Dolphin', 'Sparrow', 'Otter', 'Squirrel', 'Whale'] },
  vi: { traits: ['Xanh', 'Nhanh', 'Tốt Bụng', 'Vui Vẻ', 'Hiền', 'Dũng Cảm', 'Tươi', 'Sáng'], animals: ['Rùa', 'Cò', 'Cua', 'Cá Heo', 'Chim Sẻ', 'Rái Cá', 'Sóc', 'Cá Voi'] },
  ko: { traits: ['초록', '빠른', '다정한', '맑은', '느긋한', '씩씩한', '즐거운', '반짝이는'], animals: ['거북', '왜가리', '꽃게', '돌고래', '참새', '수달', '다람쥐', '고래'] },
}

/** The longest nickname the server takes. */
export const MAX_NAME = 24

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]

/** A name that says nothing about the person, such as "Green Turtle 27". */
export function randomName(lang: Lang): string {
  const trait = pick(WORDS[lang].traits)
  const animal = pick(WORDS[lang].animals)
  return `${lang === 'vi' ? `${animal} ${trait}` : `${trait} ${animal}`} ${1 + Math.floor(Math.random() * 99)}`
}

/** Up to two letters for the round avatar. */
export const initials = (name: string) =>
  name.split(/\s+/).filter((x) => x && !/^\d/.test(x)).slice(0, 2).map((x) => [...x][0].toUpperCase()).join('') || '?'
