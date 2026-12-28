import { useEffect, useRef, useState, type ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  CupSoda,
  FileText,
  Globe,
  House,
  Leaf,
  Map as MapIcon,
  MapPin as MapPinIcon,
  Package,
  Recycle,
  Search,
  Sprout,
  Trash2,
  Truck,
  X,
} from 'lucide-react'
import { LANGS, useI18n } from './i18n'
import { Mascot } from './Mascot'
import { useStore } from './store'
import type { Key } from './i18n/en'
import type { Cat, Material, Post, Role } from './data'

/* ---------- small pieces ---------- */

export function ScanIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 8V5a2 2 0 0 1 2-2h3" />
      <path d="M16 3h3a2 2 0 0 1 2 2v3" />
      <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
      <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
      <circle cx="12" cy="12" r="3.2" />
    </svg>
  )
}

export function MaterialIcon({ material, size = 26 }: { material: Material; size?: number }) {
  const p = { size, strokeWidth: 1.8 }
  if (material === 'pet') return <CupSoda {...p} />
  if (material === 'cardboard') return <Package {...p} />
  if (material === 'paper') return <FileText {...p} />
  if (material === 'food') return <Leaf {...p} />
  if (material === 'other') return <Trash2 {...p} />
  return <Recycle {...p} />
}

export function CatBadge({ cat }: { cat: Cat }) {
  const { t } = useI18n()
  const key: Key = cat === 'recyclable' ? 'cat.recyclable' : cat === 'food' ? 'cat.food' : cat === 'hazard' ? 'cat.hazard' : 'cat.other'
  return <span className={`badge badge-${cat}`}><i className="dot" />{t(key)}</span>
}

export function Btn({ children, variant = 'primary', onClick, disabled, className = '' }: { children: ReactNode; variant?: 'primary' | 'ghost' | 'dark' | 'outline' | 'text'; onClick?: () => void; disabled?: boolean; className?: string }) {
  return (
    <button type="button" className={`btn btn-${variant} ${className}`} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  )
}

export function Chip({ active, onClick, disabled, children }: { active?: boolean; onClick?: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" disabled={disabled} className={`chip${active ? ' active' : ''}`} onClick={onClick}>
      {children}
    </button>
  )
}

export function Toast({ text }: { text: string | null }) {
  if (!text) return null
  return <div className="toast" role="status">{text}</div>
}

export function useToast() {
  const [text, setText] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const show = (s: string) => {
    setText(s)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setText(null), 2200)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return { text, show }
}

/* ---------- language switcher (globe → EN / VI / KO) ---------- */


/* ---------- flags (inline SVG so they render on every OS) ---------- */

export function Flag({ code }: { code: string }) {
  const common = { width: 20, height: 14, viewBox: '0 0 20 14', className: 'flag', 'aria-hidden': true } as const
  if (code === 'vi')
    return (
      <svg {...common}>
        <rect width="20" height="14" fill="#da251d" />
        <polygon fill="#ffff00" points="10,2.6 11.2,6 14.8,6 11.9,8.1 13,11.5 10,9.4 7,11.5 8.1,8.1 5.2,6 8.8,6" />
      </svg>
    )
  if (code === 'ko')
    return (
      <svg {...common} viewBox="-36 -24 72 48" preserveAspectRatio="xMidYMid slice">
        {/* Drawn to the official construction: the tilt is the diagonal of the 3:2 flag. Units are 1/24 of the circle. */}
        <path d="M-36-24h72v48h-72z" fill="#fff" />
        <g transform="rotate(-56.31)">
          {/* geon top left, gon bottom right */}
          <path d="M-6-26H6M-6-22H6M-6-18H6M-6 18H6M-6 22H6M-6 26H6" stroke="#000" strokeWidth="2" />
          <path d="M0 17v10" stroke="#fff" />
          <circle r="12" fill="#cd2e3a" />
          <path d="M0-12A6 6 0 0 0 0 0A6 6 0 0 1 0 12A12 12 0 0 1 0-12Z" fill="#0047a0" />
        </g>
        <g transform="rotate(-123.69)">
          {/* ri bottom left, gam top right */}
          <path d="M-6-26H6M-6-22H6M-6-18H6M-6 18H6M-6 22H6M-6 26H6" stroke="#000" strokeWidth="2" />
          <path d="M0-23.5v3M0 17v3.5M0 23.5v3.5" stroke="#fff" />
        </g>
      </svg>
    )
  return (
    <svg {...common}>
      <rect width="20" height="14" fill="#012169" />
      <path d="M0 0L20 14M20 0L0 14" stroke="#fff" strokeWidth="2.4" />
      <path d="M0 0L20 14M20 0L0 14" stroke="#c8102e" strokeWidth="1" />
      <path d="M10 0V14M0 7H20" stroke="#fff" strokeWidth="4" />
      <path d="M10 0V14M0 7H20" stroke="#c8102e" strokeWidth="2.2" />
    </svg>
  )
}

export function LangSwitch({ compact = false, mini = false }: { compact?: boolean; mini?: boolean }) {
  const { lang, setLang, t } = useI18n()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])
  return (
    <div className="lang" ref={ref}>
      <button type="button" className={`lang-btn${compact ? ' compact' : ''}${mini ? ' mini' : ''}`} aria-haspopup="listbox" aria-expanded={open} aria-label={t('lang.label')} onClick={() => setOpen((o) => !o)}>
        {!mini && <Globe size={16} />}
        <Flag code={lang} />
        {!mini && <span>{lang.toUpperCase()}</span>}
        <ChevronDown size={14} />
      </button>
      {open && (
        <ul className="lang-menu" role="listbox">
          {LANGS.map((l) => (
            <li key={l.code} role="option" aria-selected={l.code === lang}>
              <button
                type="button"
                className={l.code === lang ? 'on' : ''}
                onClick={() => {
                  setLang(l.code)
                  setOpen(false)
                }}
              >
                <span className="lang-item">
                  <Flag code={l.code} />
                  {l.label}
                </span>
                {l.code === lang && <Check size={15} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ---------- navigation ---------- */

export function TabBar() {
  const { t } = useI18n()
  const { role } = useStore()
  const nav = useNavigate()
  const item = (to: string, icon: ReactNode, label: string) => (
    <NavLink to={to} className={({ isActive }) => `tab${isActive ? ' on' : ''}`}>
      {icon}
      <span>{label}</span>
    </NavLink>
  )
  return (
    <nav className="tabbar" aria-label="Main">
      {item('/home', <House size={22} />, t('nav.home'))}
      {item('/map', <MapIcon size={22} />, t('nav.map'))}
      <button type="button" className="fab" aria-label={t('nav.share')} onClick={() => nav('/snap')}>
        <ScanIcon />
      </button>
      {item('/pickups', <Truck size={22} />, role === 'collector' ? t('nav.pickups') : t('nav.myShares'))}
      {item('/impact', <Sprout size={22} />, t('nav.impact'))}
    </nav>
  )
}

const ROLES: { role: Role; icon: typeof Truck; name: Key; sub: Key; does: Key }[] = [
  { role: 'resident', icon: Package, name: 'onb.resident', sub: 'onb.residentSub', does: 'role.gives' },
  { role: 'collector', icon: Truck, name: 'onb.collector', sub: 'onb.collectorSub', does: 'role.collects' },
]

/** The two roles as large cards that say what each one is for. */
export function RoleCards({ value, onPick }: { value: Role; onPick: (r: Role) => void }) {
  const { t } = useI18n()
  return (
    <div className="stack">
      {ROLES.map(({ role, icon: Icon, name, sub }) => (
        <button key={role} type="button" className={`role-card${value === role ? ' on' : ''}`} onClick={() => onPick(role)} aria-pressed={value === role}>
          <span className="role-ic"><Icon size={22} /></span>
          <span className="role-tx">
            <b>{t(name)}</b>
            <small>{t(sub)}</small>
          </span>
          <span className="role-check">{value === role && <Check size={14} />}</span>
        </button>
      ))}
    </div>
  )
}

/** Shows the current role, and changes it with one tap. */
export function RoleSwitch() {
  const { t } = useI18n()
  const { role: current, setRole } = useStore()
  return (
    <div className="seg role-seg" role="group" aria-label={t('role.switch')}>
      {ROLES.map(({ role, icon: Icon, does }) => (
        <button key={role} type="button" className={current === role ? 'on' : ''} aria-pressed={current === role} onClick={() => setRole(role)}><Icon size={16} /> {t(does)}</button>
      ))}
    </div>
  )
}

/** The way to the account page: the character, marked with the current role. */
function MeButton({ className = '' }: { className?: string }) {
  const { t } = useI18n()
  const { role } = useStore()
  const nav = useNavigate()
  const Icon = role === 'collector' ? Truck : Package
  return (
    <button type="button" className={`me-btn ${className}`} aria-label={`${t('account.title')} · ${t(`role.${role}`)}`} onClick={() => nav('/account')}>
      <span className="avatar"><Mascot /></span>
      <i className="me-role"><Icon size={10} /></i>
    </button>
  )
}

export function TopNav() {
  const { t } = useI18n()
  const { role } = useStore()
  const nav = useNavigate()
  const link = (to: string, label: string) => (
    <NavLink to={to} className={({ isActive }) => `tn-link${isActive ? ' on' : ''}`}>
      {label}
    </NavLink>
  )
  return (
    <header className="topnav">
      <button type="button" className="tn-logo" onClick={() => nav('/home')}>
        <span className="logo-mark"><img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={32} height={32} /></span>
        <b>{t('app.name')}</b>
      </button>
      <nav className="tn-links">
        {link('/home', t('nav.nearby'))}
        {link('/map', t('nav.map'))}
        {link('/pickups', role === 'collector' ? t('nav.pickups') : t('nav.myShares'))}
        {link('/impact', t('nav.impact'))}
      </nav>
      <button type="button" className="tn-search" onClick={() => nav('/guide')}>
        <Search size={16} />
        <span>{t('home.search')}</span>
      </button>
      <LangSwitch compact />
      <button type="button" className="icon-btn" aria-label="Notifications" onClick={() => nav('/notifications')}><Bell size={20} /></button>
      <button type="button" className="btn btn-primary tn-share" onClick={() => nav('/snap')}>{t('nav.share')}</button>
      <MeButton />
    </header>
  )
}

/* ---------- screen shell ---------- */

export function Screen({
  title,
  back,
  onBack,
  close,
  right,
  tabs = true,
  topnav = true,
  noLang = false,
  footer,
  dark = false,
  children,
  className = '',
}: {
  title?: ReactNode
  back?: boolean
  onBack?: () => void
  close?: boolean | string
  right?: ReactNode
  tabs?: boolean
  topnav?: boolean
  noLang?: boolean
  footer?: ReactNode
  dark?: boolean
  children: ReactNode
  className?: string
}) {
  const nav = useNavigate()
  const { t } = useI18n()
  const loc = useLocation()
  const goBack = () => (onBack ? onBack() : nav(-1))
  const hasHeader = title !== undefined || back || close || right
  return (
    <div className="shell">
      {topnav && <TopNav />}
      <main className={`screen${tabs ? ' with-tabs' : ''}${dark ? ' dark' : ''} ${className}`} key={loc.pathname}>
        {hasHeader && (
          <header className="hdr">
            <div className="hdr-l">
              {back && (
                <button type="button" className="icon-btn" onClick={goBack} aria-label={t('common.back')}>
                  <ChevronLeft size={22} />
                </button>
              )}
            </div>
            <h1 className="hdr-t">{title}</h1>
            <div className="hdr-r">
              {right}
              {!noLang && (
                <span className="hdr-lang">
                  <LangSwitch compact mini />
                </span>
              )}
              {tabs && !back && <MeButton className="hdr-me" />}
              {close && (
                <button type="button" className="icon-btn" onClick={() => (typeof close === 'string' ? nav(close) : nav('/home'))} aria-label={t('common.close')}>
                  <X size={20} />
                </button>
              )}
            </div>
          </header>
        )}
        <div className="body">{children}</div>
        {footer && <div className="footer">{footer}</div>}
      </main>
      {tabs && <TabBar />}
    </div>
  )
}

/* ---------- map ---------- */

export function MapCanvas({ children, className = '' }: { children?: ReactNode; className?: string }) {
  return <div className={`map ${className}`}>{children}</div>
}

/* marker HTML for the live map (rendered once per marker, so no React inside Leaflet) */
export function pinHtml(post: Post, active: boolean): string {
  const icon = renderToStaticMarkup(<MaterialIcon material={post.material} size={active ? 22 : 18} />)
  const taken = post.status === 'posted' ? '' : ' taken'
  return `<span class="pin pin-${post.cat}${taken}${active ? ' active' : ''}">${icon}</span>`
}

export function dotHtml(kind: 'me' | 'dropoff' | 'start' | 'end' | 'stop', n?: number): string {
  if (kind === 'me') return '<span class="me-dot"></span>'
  if (kind === 'dropoff') return `<span class="pin pin-dropoff static">${renderToStaticMarkup(<MapPinIcon size={18} />)}</span>`
  if (kind === 'start') return `<span class="stop-pin start">${renderToStaticMarkup(<Truck size={14} />)}</span>`
  if (kind === 'end') return `<span class="stop-pin end">${renderToStaticMarkup(<MapPinIcon size={14} />)}</span>`
  return `<span class="stop-pin">${n ?? ''}</span>`
}

/** The first photo of a post in a list, or its material when there is no photo */
export function PostThumb({ post, size = '', icon = 22 }: { post: Post; size?: '' | 'sm' | 'xs'; icon?: number }) {
  const [broken, setBroken] = useState(false)
  const src = post.photos?.[0]
  return (
    <span className={`thumb ${size}`}>
      {src && !broken ? <img className="thumb-img" src={src} alt="" loading="lazy" onError={() => setBroken(true)} /> : <MaterialIcon material={post.material} size={icon} />}
    </span>
  )
}
