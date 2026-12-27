import type { Lang } from './i18n'

/** Every language lists the same words in the same order, so that `nameIn` can translate a name. */
const WORDS: Record<Lang, { traits: string[]; animals: string[] }> = {
  en: { traits: ['Green', 'Quick', 'Kind', 'Sunny', 'Calm', 'Brave', 'Happy', 'Bright'], animals: ['Turtle', 'Heron', 'Crab', 'Dolphin', 'Sparrow', 'Otter', 'Squirrel', 'Whale'] },
  vi: { traits: ['Xanh', 'Nhanh', 'Tốt Bụng', 'Vui Vẻ', 'Hiền', 'Dũng Cảm', 'Tươi', 'Sáng'], animals: ['Rùa', 'Cò', 'Cua', 'Cá Heo', 'Chim Sẻ', 'Rái Cá', 'Sóc', 'Cá Voi'] },
  ko: { traits: ['초록', '빠른', '다정한', '맑은', '느긋한', '씩씩한', '즐거운', '반짝이는'], animals: ['거북', '왜가리', '꽃게', '돌고래', '참새', '수달', '다람쥐', '고래'] },
}

/** The longest nickname the server takes. */
export const MAX_NAME = 24

const INDEXES = WORDS.en.traits.map((_, i) => i)

const words = (lang: Lang, trait: number, animal: number) => {
  const [a, b] = [WORDS[lang].traits[trait], WORDS[lang].animals[animal]]
  return lang === 'vi' ? `${b} ${a}` : `${a} ${b}`
}

const GENERATED = new Map((Object.keys(WORDS) as Lang[]).flatMap((lang) => INDEXES.flatMap((t) => INDEXES.map((a) => [words(lang, t, a), [t, a] as const] as const))))

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]

/** A name that says nothing about the person, such as "Green Turtle 27". */
export function randomName(lang: Lang): string {
  return `${words(lang, pick(INDEXES), pick(INDEXES))} ${1 + Math.floor(Math.random() * 99)}`
}

/** A generated name in another language. A name the user typed is returned as it is. */
export function nameIn(lang: Lang, name: string): string {
  const [, text, number] = /^(.+) (\d{1,2})$/.exec(name) ?? []
  const known = text && GENERATED.get(text)
  return known ? `${words(lang, ...known)} ${number}` : name
}

/** Up to two letters for the round avatar. */
export const initials = (name: string) =>
  name.split(/\s+/).filter((x) => x && !/^\d/.test(x)).slice(0, 2).map((x) => [...x][0].toUpperCase()).join('') || '?'
