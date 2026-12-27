import { useEffect, useRef, useState } from 'react'
import { LocateFixed, MapPin } from 'lucide-react'
import { api, type LatLng, type Place } from './api'
import { placeAt } from './api/public-maps'
import { Btn, Chip } from './components'
import { useI18n } from './i18n'
import type { Key } from './i18n/en'
import { PinMap } from './LiveMap'
import { useStore } from './store'

type Found = { q: string; places: Place[]; failed: boolean }

/** Places for the text, once typing pauses. `null` while there is nothing to show yet. */
export function usePlaces(q: string): Found | null {
  const text = q.trim()
  const [found, setFound] = useState<Found | null>(null)
  useEffect(() => {
    if (text.length < 2) return
    let current = true
    const timer = window.setTimeout(() => {
      api.places(text).then(
        (places) => current && setFound({ q: text, places, failed: false }),
        () => current && setFound({ q: text, places: [], failed: true }),
      )
    }, 400)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [text])
  return found?.q === text ? found : null
}

export function PlaceList({ found, onPick }: { found: Found | null; onPick: (p: Place) => void }) {
  const { t } = useI18n()
  if (!found) return null
  return (
    <ul className="places">
      {found.places.map((p, i) => (
        <li key={i}>
          <button type="button" onClick={() => onPick(p)}>
            <MapPin size={16} />
            <span><b>{p.name}</b><small className="muted block">{p.area}</small></span>
          </button>
        </li>
      ))}
      {found.places.length === 0 && <li className="muted none">{t(found.failed ? 'error.map' : 'places.none')}</li>}
    </ul>
  )
}

export type Spot = { area: string; address: string; lat: number; lng: number }

/** The city centre, where the map opens when the phone's position is not known */
const CENTER: LatLng = [16.0605, 108.212]

/** Move the map under the pin. The nearest address is looked up once the map rests. */
function PinPicker({ start, onPick }: { start: LatLng; onPick: (s: Spot) => void }) {
  const { t } = useI18n()
  const [at, setAt] = useState(start)
  /** `place` is null where the map has no address, or the lookup failed */
  const [near, setNear] = useState<{ at: LatLng; place: Place | null } | null>(null)
  useEffect(() => {
    let current = true
    const show = (place: Place | null) => current && setNear({ at, place })
    const timer = window.setTimeout(() => placeAt(at).then(show, () => show(null)), 500)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [at])
  // On a phone the button below the map would open out of sight
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }, [])
  const found = near?.at === at ? near : null
  const address = found?.place ? fullAddress(found.place.name, found.place.area) : at.map((x) => x.toFixed(5)).join(', ')
  return (
    <div className="pin-picker" ref={box}>
      <div className="pin-map">
        <PinMap start={start} onMove={setAt} />
        <MapPin className="pin-center" size={40} aria-hidden />
      </div>
      <small className="muted">{t('pin.move')}</small>
      <b role="status">{!found ? t('pin.finding') : found.place ? address : t('pin.unknown')}</b>
      <Btn disabled={!found} onClick={() => onPick({ area: found?.place?.area ?? 'Đà Nẵng', address, lat: at[0], lng: at[1] })}>{t('pin.set')}</Btn>
    </div>
  )
}

const fullAddress = (name: string, area: string) => (name.includes(area) ? name : `${name}, ${area}`).slice(0, 100)

/**
 * Address box: a spot counts only once it is picked from the list or on the map, so it always has a
 * position. After picking on the map the text can be corrected without losing the pin.
 */
export function AddressField({ label, spot, onChange }: { label: string; spot: Spot | null; onChange: (s: Spot | null) => void }) {
  const { t } = useI18n()
  const { me, locate } = useStore()
  const [text, setText] = useState(spot?.address ?? '')
  const [pinned, setPinned] = useState(false)
  const [map, setMap] = useState<'here' | 'open' | null>(null)
  const [locating, setLocating] = useState(false)
  const [problem, setProblem] = useState<Key | null>(null)
  const found = usePlaces(spot ? '' : text)
  return (
    <div className="field address">
      <label>
        <span>{label}</span>
        <input
          value={text}
          maxLength={100}
          placeholder={t('write.spotPh')}
          autoComplete="off"
          onChange={(e) => {
            const typed = e.target.value
            setText(typed)
            if (pinned && spot && typed.trim()) return onChange({ ...spot, address: typed.trim() })
            setPinned(false)
            onChange(null)
          }}
        />
      </label>
      {!spot && !map && <PlaceList
        found={found}
        onPick={(p) => {
          // the map often knows the street but not the house: keep the number that was typed
          const number = /^\d+[\w/]*(?=\s)/.exec(text.trim())?.[0]
          const address = fullAddress(number && !/\d/.test(p.name) ? `${number} ${p.name}` : p.name, p.area)
          setText(address)
          onChange({ area: p.area, address, lat: p.lat, lng: p.lng })
        }}
      />}
      <div className="row gap">
        <Chip
          active={map === 'here'}
          disabled={locating}
          onClick={async () => {
            setLocating(true)
            setMap(null)
            const failed = await locate()
            setProblem(failed)
            setMap(failed ? 'open' : 'here')
            setLocating(false)
          }}
        >
          <LocateFixed size={14} /> {t(locating ? 'pin.locating' : 'pin.here')}
        </Chip>
        <Chip
          active={map === 'open'}
          onClick={() => {
            setProblem(null)
            setMap(map === 'open' ? null : 'open')
          }}
        >
          <MapPin size={14} /> {t('pin.map')}
        </Chip>
      </div>
      {problem && map && <small className="warn">{t(problem)}</small>}
      {map && (
        <PinPicker
          key={map}
          start={map === 'here' ? [me.lat, me.lng] : spot ? [spot.lat, spot.lng] : CENTER}
          onPick={(s) => {
            setText(s.address)
            setPinned(true)
            setMap(null)
            onChange(s)
          }}
        />
      )}
      {!spot && !found && !map && <small className="muted">{t('write.spotPick')}</small>}
      {spot && pinned && !map && <small className="muted">{t('pin.edit')}</small>}
    </div>
  )
}
