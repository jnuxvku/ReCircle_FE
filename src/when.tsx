import { useEffect, useState } from 'react'
import { Btn } from './components'
import { halfHours, type Window } from './data'
import { dayText } from './helpers'
import { useI18n } from './i18n'
import type { Key } from './i18n/en'
import { addDays, clock, today, weekday } from './logic'

export type When = { date: string; time: string }

const DAY_KEYS: Key[] = ['day.sun', 'day.mon', 'day.tue', 'day.wed', 'day.thu', 'day.fri', 'day.sat']

const nextDays = () => [0, 1, 2, 3].map((i) => addDays(today(), i))

const isAhead = (w: When) => w.date > today() || (w.date === today() && w.time > clock(new Date().toISOString()))

/** Every half hour of the window that is still to come on that day. */
const openSlots = (w: Window, date: string) => halfHours(w.from, w.to).filter((time) => isAhead({ date, time }))

/** The next half hour the giver offers. */
export function firstWhen(w: Window): When {
  const date = nextDays().find((d) => openSlots(w, d).length > 0) ?? addDays(today(), 1)
  return { date, time: openSlots(w, date)[0] ?? w.from }
}

/** Any minute is fine, as long as it is in the window and still to come. */
export const isOpen = (w: Window, when: When) => when.time >= w.from && when.time <= w.to && isAhead(when)

/** Day and time buttons, within the window the giver offered. */
export function WhenPicker({ window: w, value, onChange }: { window: Window; value: When; onChange: (w: When) => void }) {
  const { t } = useI18n()
  const open = openSlots(w, value.date)
  return (
    <>
      <p className="label">{t('reserve.day')}</p>
      <div className="days">
        {nextDays().map((d) => (
          <button key={d} type="button" className={`day${value.date === d ? ' on' : ''}`} aria-pressed={value.date === d} disabled={openSlots(w, d).length === 0} onClick={() => onChange(isOpen(w, { ...value, date: d }) ? { ...value, date: d } : { date: d, time: openSlots(w, d)[0] })}>
            <small>{d === today() ? t('reserve.today') : t(DAY_KEYS[weekday(d)])}</small>
            <b>{Number(d.slice(8))}</b>
          </button>
        ))}
      </div>
      <div className="row between"><p className="label">{t('reserve.time')}</p><small className="muted">{t('reserve.window', { w: `${w.from} – ${w.to}` })}</small></div>
      <div className="slots">
        {open.map((s) => (
          <button key={s} type="button" className={`slot${value.time === s ? ' on' : ''}`} aria-pressed={value.time === s} onClick={() => onChange({ ...value, time: s })}>{s}</button>
        ))}
      </div>
      <label className="row between own-time">
        <span>{t('reserve.own')}</span>
        <input type="time" value={value.time} min={w.from} max={w.to} onChange={(e) => onChange({ ...value, time: e.target.value })} />
      </label>
      {!isOpen(w, value) && <p className="note" role="alert">{t('reserve.notOpen', { w: `${w.from} – ${w.to}` })}</p>}
    </>
  )
}

/** Asks for the new day and time of a pickup. */
export function ChangeTimeSheet({ window: w, current, busy, onSave, onClose }: { window: Window; current: When; busy: boolean; onSave: (w: When) => void; onClose: () => void }) {
  const { t } = useI18n()
  const [when, setWhen] = useState<When>(() => (nextDays().includes(current.date) && isOpen(w, current) ? current : firstWhen(w)))
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  const same = when.date === current.date && when.time === current.time
  return (
    <div className="sheet-wrap modal" role="dialog" aria-modal="true" aria-label={t('shares.changeTime')} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet">
        <span className="grab" />
        <h2>{t('shares.changeTime')}</h2>
        <p className="muted">{t('when.now', { when: `${dayText(current.date, t)} ${current.time}` })}</p>
        <WhenPicker window={w} value={when} onChange={setWhen} />
        <Btn disabled={busy || same || !isOpen(w, when)} onClick={() => onSave(when)}>{t('when.save')}</Btn>
        <Btn variant="text" onClick={onClose}>{t('common.close')}</Btn>
      </div>
    </div>
  )
}
