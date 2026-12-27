import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { ChevronRight, Plus, Trash2, Truck } from 'lucide-react'
import { Btn } from './components'
import { distText } from './helpers'
import { useI18n } from './i18n'
import { distanceM } from './logic'
import { AddressField, type Spot } from './places'
import { useStore } from './store'

/** `buys` pays for scrap, `swaps` gives plants or points, `sorts` is a sorting centre, `mine` was added by the user */
export type Dealer = { id: string; name: string; address: string; lat: number; lng: number; kind: 'buys' | 'swaps' | 'sorts' | 'mine' }

/**
 * Places in Da Nang that say they take plastic, from business directories and Evergreen Labs' sorting
 * guide (2022 to 2024). Nobody has checked that they are still open, and some positions are only the
 * right street, so the app asks to call or check first.
 */
export const DEALERS: Dealer[] = [
  { id: 'tan-thanh-dat', name: 'Tân Thành Đạt', address: '40 Lê Văn Hiến, Ngũ Hành Sơn', lat: 16.0367, lng: 108.2437, kind: 'buys' },
  { id: 'phuong-long', name: 'Phương Long', address: '65/97 Tô Hiến Thành, Sơn Trà', lat: 16.0616, lng: 108.2433, kind: 'buys' },
  { id: 'nam-khoi-quan', name: 'Nam Khởi Quân', address: '32 Thanh Vinh 11, Liên Chiểu', lat: 16.0748, lng: 108.123, kind: 'buys' },
  { id: 'nhat-linh', name: 'Nhật Linh', address: '54 Nguyễn Tất Thành, Hải Châu', lat: 16.0856, lng: 108.2143, kind: 'buys' },
  { id: 'hieu-le', name: 'Hiếu Lê', address: '181/2 Cách Mạng Tháng 8, Cẩm Lệ', lat: 16.0196, lng: 108.2098, kind: 'buys' },
  { id: 'hoang-quang', name: 'Hoàng Quang', address: '159 Trường Sơn, Cẩm Lệ', lat: 16.0111, lng: 108.18, kind: 'buys' },
  { id: 'phe-lieu-da-nang', name: 'Phế Liệu Đà Nẵng', address: 'Đường Số 9, KCN Hòa Khánh', lat: 16.0801, lng: 108.1359, kind: 'buys' },
  { id: 'green-da-nang', name: 'Green Da Nang', address: '129/80 Tiểu La, Hải Châu', lat: 16.0429, lng: 108.2172, kind: 'swaps' },
  { id: 'mrf-khue-my', name: 'MRF Khuê Mỹ', address: '39 Mai Thúc Lân, Ngũ Hành Sơn', lat: 16.0534, lng: 108.2419, kind: 'sorts' },
]

/* The choice and the user's own places stay on this device. */
const KEY = 'recircle.dealers'
type Saved = { chosen?: string; mine: Dealer[] }
const listeners = new Set<() => void>()
let unsaved: string | null = null // used when the browser refuses storage

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? unsaved ?? ''
  } catch {
    return unsaved ?? ''
  }
}
function write(next: Saved) {
  const text = JSON.stringify(next)
  try {
    localStorage.setItem(KEY, text)
  } catch {
    unsaved = text
  }
  listeners.forEach((f) => f())
}
function parse(text: string): Saved {
  try {
    const saved = JSON.parse(text) as Saved
    return Array.isArray(saved.mine) ? saved : { mine: [] }
  } catch {
    return { mine: [] }
  }
}
const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => {
    listeners.delete(f)
  }
}

/** Where the collector takes the load: their choice, or the nearest place that pays. */
export function useDealer() {
  const { me } = useStore()
  const text = useSyncExternalStore(subscribe, read)
  return useMemo(() => {
    const saved = parse(text)
    const all = [...saved.mine, ...DEALERS].map((d) => ({ ...d, distM: distanceM(me, d) })).sort((a, b) => a.distM - b.distM)
    return {
      all,
      dealer: all.find((d) => d.id === saved.chosen) ?? all.find((d) => d.kind === 'buys')!,
      choose: (id: string) => write({ ...saved, chosen: id }),
      add: (d: Omit<Dealer, 'id' | 'kind'>) => {
        const id = `mine-${Date.now()}`
        write({ chosen: id, mine: [...saved.mine, { ...d, id, kind: 'mine' }] })
      },
      remove: (id: string) => write({ chosen: saved.chosen === id ? undefined : saved.chosen, mine: saved.mine.filter((d) => d.id !== id) }),
    }
  }, [text, me])
}

/** The chosen place, with a tap to change it. */
export function DealerButton() {
  const { t } = useI18n()
  const { dealer } = useDealer()
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return (
    <>
      <button type="button" className="dealer-btn" onClick={() => setOpen(true)}>
        <span className="num dealer"><Truck size={14} /></span>
        <span className="st-tx"><b>{t('dealer.to', { name: dealer.name })}</b><small className="muted">{dealer.address}</small></span>
        <span className="link">{t('common.change')}</span>
        <ChevronRight size={16} className="muted" />
      </button>
      {open && <DealerSheet onClose={close} />}
    </>
  )
}

function DealerSheet({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  const { meKnown } = useStore()
  const { all, dealer, choose, add, remove } = useDealer()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [spot, setSpot] = useState<Spot | null>(null)
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  // on the page itself: inside the screen, the menu bar would cover the top of a long list
  return createPortal(
    <div className="sheet-wrap modal" role="dialog" aria-modal="true" aria-label={t('dealer.title')} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet">
        <span className="grab" />
        <h2>{t(adding ? 'dealer.add' : 'dealer.title')}</h2>
        {adding ? (
          <>
            <label className="field">
              <span>{t('dealer.name')}</span>
              <input value={name} maxLength={60} placeholder={t('dealer.namePh')} onChange={(e) => setName(e.target.value)} />
            </label>
            <AddressField label={t('dealer.where')} spot={spot} onChange={setSpot} />
            <Btn
              disabled={!name.trim() || !spot}
              onClick={() => {
                if (!spot) return
                add({ name: name.trim(), address: spot.address, lat: spot.lat, lng: spot.lng })
                onClose()
              }}
            >
              {t('dealer.save')}
            </Btn>
            <Btn variant="text" onClick={() => setAdding(false)}>{t('common.back')}</Btn>
          </>
        ) : (
          <>
            <p className="muted small">{t('dealer.check')}</p>
            <Btn variant="outline" onClick={() => setAdding(true)}><Plus size={16} /> {t('dealer.add')}</Btn>
            <div className="stack dealer-list">
              {all.map((d) => (
                <div key={d.id} className="dealer-row">
                  <button
                    type="button"
                    className={`opt${d.id === dealer.id ? ' on' : ''}`}
                    aria-pressed={d.id === dealer.id}
                    onClick={() => {
                      choose(d.id)
                      onClose()
                    }}
                  >
                    <span className="radio" />
                    <span className="opt-tx"><b>{d.name}</b><small className="muted">{d.address}</small><small className="green">{t(`dealer.${d.kind}`)}</small></span>
                    {meKnown && <small className="muted">{distText(d.distM)}</small>}
                  </button>
                  {d.kind === 'mine' && <button type="button" className="icon-btn" aria-label={t('dealer.remove', { name: d.name })} onClick={() => remove(d.id)}><Trash2 size={18} /></button>}
                </div>
              ))}
            </div>
            <Btn variant="text" onClick={onClose}>{t('common.close')}</Btn>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}
