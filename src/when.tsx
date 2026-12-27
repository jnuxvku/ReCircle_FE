import { useEffect, useState } from 'react'
import { Btn } from './components'
import { WINDOWS } from './data'
import { dayText } from './helpers'
import { useI18n } from './i18n'
import type { Key } from './i18n/en'
import { addDays, clock, today, weekday } from './logic'

export type When = { date: string; time: string }

const DAY_KEYS: Key[] = ['day.sun', 'day.mon', 'day.tue', 'day.wed', 'day.thu', 'day.fri', 'day.sat']

const nextDays = () => [0, 1, 2, 3].map((i) => addDays(today(), i))

/** Times of a window that are still to come on that day. */
const openSlots = (windowIdx: number, date: string) =>
  WINDOWS[windowIdx].slots.filter((s) => date > today() || (date === today() && s > clock(new Date().toISOString())))

/** The middle of the first day that still has times, or its first time when the middle has passed. */
export function firstWhen(windowIdx: number): When {
  const date = nextDays().find((d) => openSlots(windowIdx, d).length > 0)!
  const open = openSlots(windowIdx, date)
  const middle = WINDOWS[windowIdx].slots[2]
  return { date, time: open.includes(middle) ? middle : open[0] }
}

export const isOpen = (windowIdx: number, when: When) => openSlots(windowIdx, when.date).includes(when.time)

/** Day and time buttons, within the window the giver offered. */
export function WhenPicker({ windowIdx, value, onChange }: { windowIdx: number; value: When; onChange: (w: When) => void }) {
  const { t } = useI18n()
  const open = openSlots(windowIdx, value.date)
  return (
    <>
      <p className="label">{t('reserve.day')}</p>
      <div className="days">
        {nextDays().map((d) => (
          <button key={d} type="button" className={`day${value.date === d ? ' on' : ''}`} aria-pressed={value.date === d} disabled={openSlots(windowIdx, d).length === 0} onClick={() => onChange({ ...value, date: d })}>
            <small>{d === today() ? t('reserve.today') : t(DAY_KEYS[weekday(d)])}</small>
            <b>{Number(d.slice(8))}</b>
          </button>
        ))}
      </div>
      <div className="row between"><p className="label">{t('reserve.time')}</p><small className="muted">{t('reserve.window', { w: WINDOWS[windowIdx].hours })}</small></div>
      <div className="slots">
        {WINDOWS[windowIdx].slots.map((s) => (
          <button key={s} type="button" disabled={!open.includes(s)} className={`slot${value.time === s && open.includes(s) ? ' on' : ''}`} aria-pressed={value.time === s} onClick={() => onChange({ ...value, time: s })}>{s}</button>
        ))}
      </div>
    </>
  )
}

/** Asks for the new day and time of a pickup. */
export function ChangeTimeSheet({ windowIdx, current, busy, onSave, onClose }: { windowIdx: number; current: When; busy: boolean; onSave: (w: When) => void; onClose: () => void }) {
  const { t } = useI18n()
  const [when, setWhen] = useState<When>(() => (nextDays().includes(current.date) && openSlots(windowIdx, current.date).length > 0 ? current : firstWhen(windowIdx)))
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
        <WhenPicker windowIdx={windowIdx} value={when} onChange={setWhen} />
        <Btn disabled={busy || same || !isOpen(windowIdx, when)} onClick={() => onSave(when)}>{t('when.save')}</Btn>
        <Btn variant="text" onClick={onClose}>{t('common.close')}</Btn>
      </div>
    </div>
  )
}
