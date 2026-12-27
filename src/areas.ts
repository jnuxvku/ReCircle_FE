import { useEffect, useState } from 'react'
import { placeAt } from './api/public-maps'
import { useI18n, type Lang } from './i18n'
import { useStore } from './store'

/** Da Nang's districts as Koreans write them */
const KO: Record<string, string> = {
  'Đà Nẵng': '다낭',
  'Hải Châu': '하이쩌우',
  'Thanh Khê': '타인케',
  'Sơn Trà': '선짜',
  'Ngũ Hành Sơn': '응우하인선',
  'Liên Chiểu': '리엔찌에우',
  'Cẩm Lệ': '껌레',
  'Hòa Vang': '호아방',
}

const latin = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')

/** A district in the reader's language. The map service writes some as "… Ward". Names we have no Korean for stay as they are. */
export function areaText(area: string, lang: Lang): string {
  const name = area.replace(/ (Ward|District)$/, '').normalize('NFC')
  if (lang === 'vi') return name
  if (lang === 'en') return latin(name)
  return Object.entries(KO).find(([k]) => latin(k) === latin(name))?.[1] ?? name
}

let last: { at: string; area: string } | null = null

/** The district the user is in, or the city while that is not known */
export function useMyArea(): string {
  const { lang, t } = useI18n()
  const { me, meKnown } = useStore()
  const at = meKnown ? `${me.lat.toFixed(3)},${me.lng.toFixed(3)}` : null
  const [area, setArea] = useState(last?.at === at ? last?.area : undefined)
  useEffect(() => {
    if (!at || last?.at === at) return
    let current = true
    const [lat, lng] = at.split(',').map(Number)
    placeAt([lat, lng]).then(
      (p) => {
        if (!p) return
        last = { at, area: p.area }
        if (current) setArea(p.area)
      },
      () => {}, // the city name stays
    )
    return () => {
      current = false
    }
  }, [at])
  return area ? areaText(area, lang) : t('common.city')
}
