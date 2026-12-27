import type { ReactNode } from 'react'
import type { Cat } from './data'

/**
 * The bag character ("Mascot" in the Figma file): one shape, one colour, eyes, and at most one thing in its hand.
 * It only decorates: the text beside it has to say everything, so it is hidden from screen readers.
 */
export type MascotState = 'default' | 'hello' | 'ai' | 'waiting' | 'pickup' | 'done' | 'hazard' | 'empty' | 'recyclable' | 'food' | 'other'

const INK = '#111'
const COLOR: Partial<Record<MascotState, string>> = { recyclable: 'var(--blue)', food: 'var(--orange)', other: '#6b7280', empty: '#a3aab2' }

const line = (d: string, width: number, stroke = INK) => <path d={d} fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />

function Bag({ color }: { color: string }) {
  return (
    <g fill={color}>
      <path d="M64 52C56 42 44 34 40 22C38 14 47 11 53 16C61 21 67 28 71 34C75 28 81 21 89 16C95 11 104 14 102 22C98 34 86 42 78 52Z" />
      <path d="M71 42C80 50 98 56 110 74C124 96 124 124 108 136C98 143 44 143 34 136C18 124 18 96 32 74C44 56 62 50 71 42Z" />
    </g>
  )
}

/** dx, dy: where it looks. y: how high the eyes sit */
function Eyes({ dx = 0, dy = 1, y = 90, happy = false }: { dx?: number; dy?: number; y?: number; happy?: boolean }) {
  return (
    <>
      <g fill="#fff"><ellipse cx="62" cy={y} rx="10.5" ry="13.5" /><ellipse cx="82" cy={y} rx="10.5" ry="13.5" /></g>
      {happy
        ? line('M58 93C60 86 65 86 67 93M77 93C79 86 84 86 86 93', 4)
        : <g fill={INK}><ellipse cx={63.5 + dx} cy={y + dy} rx="5.5" ry="7.5" /><ellipse cx={80.5 + dx} cy={y + dy} rx="5.5" ry="7.5" /></g>}
    </>
  )
}

/** Drawn around the hand */
const PROPS: Partial<Record<MascotState, ReactNode>> = {
  ai: <>{line('M-9 20L1-6', 9)}<circle cx="8" cy="-24" r="16" fill="#fff" stroke={INK} strokeWidth="8" /></>,
  waiting: <><circle cx="3" cy="-8" r="21" fill={INK} />{line('M3-20V-7L11-2', 5, '#fff')}</>,
  pickup: <g transform="rotate(18)">{line('M0 26L-13-26L-8-36M0 26L13-26L8-36', 8)}</g>,
  hazard: (
    <>
      {line('M-6 34L4-20', 8)}
      <g transform="translate(6 -32) rotate(10)">
        <path d="M0-17L18 13H-18Z" fill="var(--red)" stroke="var(--red)" strokeWidth="8" strokeLinejoin="round" />
        {line('M0-8V1', 5, '#fff')}
        <circle cy="9" r="2.8" fill="#fff" />
      </g>
    </>
  ),
  recyclable: (
    <g transform="translate(1 -6) rotate(14)" fill={INK}>
      <rect x="-6" y="-32" width="12" height="7" rx="2.5" />
      <path d="M-5-22H5C5-15 12-14 12-6V20C12 24 10 26 6 26H-6C-10 26-12 24-12 20V-6C-12-14-5-15-5-22Z" />
    </g>
  ),
  food: (
    <g transform="translate(3 -9) rotate(14)">
      <path d="M-16-19C-8-25 8-25 16-19C6-8 6 8 16 19C8 25-8 25-16 19C-6 8-6-8-16-19Z" fill={INK} />
      {line('M0-22C0-29 3-32 7-34', 5)}
    </g>
  ),
  other: <g transform="rotate(18)">{line('M0 32V-34', 8)}<rect x="2" y="-38" width="13" height="22" rx="3" fill={INK} /></g>,
}

const ARM = 'M106 92C116 86 123 77 126 66'
const ARM_LEFT = 'M38 92C28 86 21 77 18 66'

export function Mascot({ state = 'default', size = 96, className = '' }: { state?: MascotState; size?: number; className?: string }) {
  const color = COLOR[state] ?? 'var(--green)'
  const prop = PROPS[state]
  // without anything beside it, the bag itself is centred and fills the square
  const alone = state === 'default'
  return (
    <svg className={`mascot ${className}`} width={size} height={size} viewBox={alone ? '2 7 140 140' : state === 'done' ? '-3 2 150 150' : state === 'empty' ? '-2 38 148 114' : '8 4 160 146'} aria-hidden focusable="false" data-state={state}>
      {state === 'empty' ? (
        <>
          <g transform="translate(-8.6 62.5) scale(1.12 .56)"><Bag color={color} /></g>
          <Eyes dy={4} y={116} />
          <rect x="48" y="100" width="48" height="14" fill={color} />
        </>
      ) : (
        <>
          {prop && <g transform="translate(135 98)">{prop}</g>}
          {(state === 'hello' || state === 'done') && line(ARM, 17, color)}
          {state === 'done' && line(ARM_LEFT, 17, color)}
          <Bag color={color} />
          <Eyes dx={state === 'ai' || state === 'waiting' ? 3 : 0} dy={state === 'ai' ? -2 : state === 'hazard' ? 3 : 1} happy={state === 'done'} />
          {state === 'hazard' && <path d="M46 91L70 74H46ZM98 91L74 74H98Z" fill={color} />}
          {state === 'hello' && line('M141 50C146 54 149 60 149 67', 5)}
          {prop && <circle cx="123" cy="114" r="11" fill={color} />}
        </>
      )}
    </svg>
  )
}

export const catMascot = (cat: Cat): MascotState => (cat === 'hazard' ? 'hazard' : cat)

/** What a list shows when there is nothing in it */
export function Empty({ state = 'empty', children }: { state?: MascotState; children: ReactNode }) {
  return (
    <div className="empty">
      <Mascot state={state} size={112} />
      <p className="muted center">{children}</p>
    </div>
  )
}
