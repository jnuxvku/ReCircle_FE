import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bell, Check, MapPin, ChevronRight, CupSoda, Heart, Image as ImageIcon, Minus, Plus, Recycle, Search, ShieldCheck, Zap } from 'lucide-react'
import { Btn, CatBadge, Chip, LangSwitch, MapCanvas, MaterialIcon, PostThumb, Screen, ScanIcon, Toast, dotHtml, pinHtml, useToast, RoleCards, RoleSwitch } from '../components'
import { LiveMap, toLatLng } from '../LiveMap'
import { Empty, Mascot, catMascot } from '../Mascot'
import { areaText, useMyArea } from '../areas'
import { inView, openFirst, type View } from '../view'
import { PhotoPicker } from '../PhotoPicker'
import { AddressField, type Spot } from '../places'
import { useCamera } from '../useCamera'
import { useI18n, type Lang } from '../i18n'
import { useData, useStore, type Draft } from '../store'
import { agoText, distText, fileToDataUrl, materialFor, materialText, postTitle } from '../helpers'
import { api, type ClassifyHint, type Guess, type Names } from '../api'
import { DEFAULT_WINDOW, co2Of, halfHours, roundKg, type Cat, type Material, type Post, type Role } from '../data'
import { cleanDecimal } from '../logic'
import type { Key } from '../i18n/en'

/* 01 Onboarding · Role */
export function Onboarding() {
  const { t } = useI18n()
  const nav = useNavigate()
  const { role, setRole } = useStore()
  const [pick, setPick] = useState<Role>(role)
  return (
    <Screen
      tabs={false}
      topnav={false}
      className="onb"
      noLang
      right={<LangSwitch />}
      title=""
      footer={
        <>
          <Btn
            onClick={() => {
              setRole(pick)
              nav(pick === 'resident' ? '/home' : '/map')
            }}
          >
            {t('onb.continue')}
          </Btn>
        </>
      }
    >
      <div className="cols">
        <div className="col">
          <div className="onb-hero">
            <Mascot state="hello" size={132} className="onb-mascot" />
            <h2>{t('onb.title')}</h2>
            <p>{t('onb.sub')}</p>
          </div>
        </div>
        <div className="col">
          <p className="label">{t('onb.how')}</p>
          <RoleCards value={pick} onPick={setPick} />
        </div>
      </div>
    </Screen>
  )
}

/* post list row, shared by home and desktop */
export function PostRow({ post, onClick, active }: { post: Post; onClick: () => void; active?: boolean }) {
  const { t, lang } = useI18n()
  const { toggleFav } = useStore()
  const fav = post.saved
  const taken = post.status !== 'posted' // cannot be opened, but the heart still works
  return (
    <button type="button" className={`post-row${active ? ' active' : ''}`} aria-disabled={taken} onClick={taken ? undefined : onClick}>
      <PostThumb post={post} icon={30} />
      <span className="pr-main">
        <b className="pr-title">{postTitle(post, t)}</b>
        <small className="muted">{areaText(post.area, lang)} · {agoText(post, t)}</small>
        <span className="pr-meta">
          <CatBadge cat={post.cat} />
          <small className="muted">≈ {post.kg} kg</small>
        </span>
        <span className="pr-foot">
          {post.status === 'reserved' ? <span className="muted strong">{t('home.reserved')}</span> : <b className="green">{t('common.free')}</b>}
          <span
            className={`muted heart${fav ? ' on' : ''}`}
            role="button"
            tabIndex={0}
            aria-pressed={fav}
            aria-label="Save"
            onClick={(ev) => {
              ev.stopPropagation()
              toggleFav(post)
            }}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' || ev.key === ' ') {
                ev.preventDefault()
                ev.stopPropagation()
                toggleFav(post)
              }
            }}
          >
            <Heart size={14} fill={fav ? 'currentColor' : 'none'} /> {post.saves}
          </span>
        </span>
      </span>
    </button>
  )
}

/* 02 Home · Nearby feed (+ 13 Desktop) */
export function Home() {
  const { t } = useI18n()
  const nav = useNavigate()
  const area = useMyArea()
  const { feed, mine } = useData()
  const { me, meKnown, locate, role } = useStore()
  useEffect(() => void locate(), [locate])
  const requests = mine.filter((p) => p.pickup?.status === 'waiting').length
  const [filter, setFilter] = useState<'all' | Cat | 'near'>('all')
  const [focus, setFocus] = useState<string | null>(null)
  /** null on phones, where home has no map */
  const [view, setView] = useState<View | null>(null)
  const matching = feed.filter((p) => (filter === 'all' ? true : filter === 'near' ? p.distM <= 1000 : p.cat === filter))
  const list = openFirst(view ? inView(matching, view) : meKnown ? [...matching].sort((a, b) => a.distM - b.distM) : matching)
  const open = list.filter((p) => p.status === 'posted')
  const focused = open.find((p) => p.id === focus) ?? open[0]
  return (
    <Screen
      title={
        <span className="area-title"><MapPin size={20} /> {area}</span>
      }
      right={
        <>
          <button type="button" className="icon-btn" onClick={() => nav('/guide')} aria-label={t('home.search')}><Search size={20} /></button>
          <button type="button" className="icon-btn" aria-label="Notifications" onClick={() => nav('/notifications')}><Bell size={20} /></button>
        </>
      }
      className="home"
    >
      <div className="home-grid">
        <section className="home-list">
          <RoleSwitch />
          {requests > 0 && (
            <button type="button" className="banner-mint big request" onClick={() => nav('/pickups')}>
              <Mascot state="waiting" size={52} />
              <span className="grow"><b>{t('home.requests', { n: requests })}</b><small className="block">{t('home.requestsSub')}</small></span>
              <ChevronRight size={16} />
            </button>
          )}
          {requests === 0 && (
            <button type="button" className={`promo ${role}`} onClick={() => nav(role === 'resident' ? '/snap' : '/map')}>
              <span className="grow"><b>{t(`promo.${role}`)}</b><small>{t(`promo.${role}Sub`)}</small></span>
              <Mascot state={role === 'resident' ? 'ai' : 'pickup'} size={92} />
            </button>
          )}
          <div className="chips">
            <Chip active={filter === 'all'} onClick={() => setFilter('all')}>{t('home.all')}</Chip>
            <Chip active={filter === 'recyclable'} onClick={() => setFilter('recyclable')}>{t('cat.recyclable')}</Chip>
            <Chip active={filter === 'food'} onClick={() => setFilter('food')}>{t('cat.food')}</Chip>
            <Chip active={filter === 'other'} onClick={() => setFilter('other')}>{t('cat.other')}</Chip>
            <Chip active={filter === 'near'} onClick={() => setFilter('near')}>{t('home.within1km')}</Chip>
          </div>
          <p className="count">{t('home.count', { n: list.length })}</p>
          {list.length === 0 && <Empty>{t(feed.length === 0 ? 'home.none' : matching.length === 0 ? 'home.empty' : 'map.noneHere')}</Empty>}
          <div className="list">
            {list.map((p) => (
              <PostRow key={p.id} post={p} active={focused?.id === p.id} onClick={() => nav(`/post/${p.id}`)} />
            ))}
          </div>
        </section>
        <section className="home-map" aria-hidden={false}>
          <MapCanvas>
            <LiveMap
              fit={meKnown ? [toLatLng(me)] : undefined}
              onView={setView}
              markers={[
                ...matching.map((p) => ({ id: p.id, at: toLatLng(p), html: pinHtml(p, focused?.id === p.id), label: postTitle(p, t), onClick: p.status === 'posted' ? () => setFocus(p.id) : undefined })),
                ...(meKnown ? [{ id: 'me', at: toLatLng(me), html: dotHtml('me') }] : []),
              ]}
            />
            {focused && (
              <button type="button" className="map-card" onClick={() => nav(`/post/${focused.id}`)}>
                <PostThumb key={focused.id} post={focused} size="sm" icon={20} />
                <span><b>{postTitle(focused, t)}</b><small className="muted">≈ {focused.kg} kg · {distText(focused.distM)}</small></span>
              </button>
            )}
          </MapCanvas>
        </section>
      </div>
    </Screen>
  )
}

/* 03 Snap a photo */
export function Snap() {
  const { t } = useI18n()
  const nav = useNavigate()
  const { setPhoto, startDraft, showError } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const camera = useCamera()
  const analyze = async (photo: string | null, hint: ClassifyHint = 'ok') => {
    if (busy) return
    setBusy(true)
    setPhoto(photo)
    try {
      const r = await api.classify(photo, hint)
      if (r.status === 'ok' && r.cat !== 'hazard') {
        startDraft({ cat: r.cat, aiMaterial: r.material, material: r.material, kg: r.kg, qty: r.qty ?? 1, confidence: r.confidence, itemKey: r.itemKey, item: r.item, names: r.names })
        nav('/result')
      } else if (r.status === 'unsure') nav('/unsure', { state: { confidence: r.confidence, guesses: r.guesses } })
      else nav('/not-for-pickup', { state: { confidence: r.confidence, names: r.names, guesses: r.guesses } })
    } catch (e) {
      showError(e)
      setBusy(false)
    }
  }
  const analyzeRef = useRef(analyze)
  analyzeRef.current = analyze
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '1') void analyzeRef.current(null, 'ok')
      if (e.key === '2') void analyzeRef.current(null, 'unsure')
      if (e.key === '3') void analyzeRef.current(null, 'rejected')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <Screen
      dark
      tabs={false}
      topnav={false}
      className="snap"
      close="/home"
      title={t('snap.title')}
      right={camera.hasTorch && <button type="button" className={`icon-btn${camera.torch ? ' torch-on' : ''}`} aria-label="Flash" aria-pressed={camera.torch} onClick={() => void camera.toggleTorch()}><Zap size={20} /></button>}
    >
      <div className="viewfinder">
        <video ref={camera.video} className={camera.state === 'on' ? 'on' : ''} muted playsInline />
        <span className="vf-pill"><ScanIcon size={14} /> {t('snap.hint')}</span>
        <span className="corner tl" /><span className="corner tr" /><span className="corner bl" /><span className="corner br" />
        {camera.state !== 'on' && <CupSoda size={120} strokeWidth={1.2} className="vf-ic" />}
        {camera.state === 'off' && <p className="vf-off">{t('snap.noCamera')}</p>}
      </div>
      <p className="snap-tip">{t('snap.tip')}</p>
      <div className="shutter-row">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(ev) => {
            const f = ev.target.files?.[0]
            if (!f) return
            fileToDataUrl(f).then((src) => analyze(src), showError)
            ev.target.value = ''
          }}
        />
        <button type="button" className="sq-btn" onClick={() => fileRef.current?.click()} aria-label="Gallery"><ImageIcon size={22} /></button>
        <button type="button" className="shutter" onClick={() => {
          const shot = camera.capture()
          if (shot) void analyze(shot)
          else fileRef.current?.click()
        }} aria-label="Shutter" disabled={busy} />
        <button type="button" className="sq-btn" onClick={() => nav('/guide')} aria-label="Sorting guide"><Recycle size={22} /></button>
      </div>
      <p className="snap-demo">{t('snap.demo')}</p>
      {busy && <div className="analyzing"><div className="analyzing-card" role="status"><Mascot state="ai" size={120} />{t('snap.analyzing')}</div></div>}
    </Screen>
  )
}

const TIPS: Record<Material, Key[]> = {
  pet: ['result.tip1', 'result.tip2', 'result.tip3'],
  alu: ['result.tipEmpty', 'result.tip3'],
  cardboard: ['guide.i2s'],
  paper: ['result.tipDry'],
  food: ['guide.i3s'],
  other: ['result.tipEmpty', 'result.tipDry'],
}
const itemText = (d: Draft, t: (k: Key) => string, lang: Lang) => (d.itemKey ? t(d.itemKey) : (d.names?.[lang] ?? d.item ?? ''))
const withCat = (d: Draft, cat: Cat) => ({ cat, material: materialFor(cat, d.aiMaterial) })

/* 04 AI result · editable */
export function AIResult({ dim = false }: { dim?: boolean }) {
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const { draft, setDraft, photo } = useStore()
  const cats: Cat[] = ['recyclable', 'food', 'other']
  const label = (c: Cat) => (c === 'recyclable' ? t('cat.recyclable') : c === 'food' ? t('cat.food') : t('cat.other'))
  const co2 = roundKg(co2Of(draft.material, draft.kg))
  /** A photo cannot be weighed: the estimate is the count times what one usually weighs */
  const count = (qty: number) => setDraft({ qty, kg: Math.round((draft.kg / draft.qty) * qty * 1000) / 1000 })
  return (
    <Screen
      tabs={false}
      back={!dim}
      close={!dim ? '/home' : false}
      title={t('result.title')}
      className={dim ? 'dimmed' : ''}
      footer={!dim ? <Btn onClick={() => nav('/post/new')}>{t('result.next')}</Btn> : undefined}
    >
      <div className="cols">
        <div className="col">
          <div className="photo">
            {!dim && <span className="ai-tag"><ScanIcon size={12} /> {t(draft.confidence === null ? 'result.byYou' : 'result.byAi')}</span>}
            {photo ? <img className="photo-img" src={photo} alt="" /> : <MaterialIcon material={draft.material} size={64} />}
          </div>
        </div>
        {/* Behind the question there is no answer to show yet */}
        {!dim && <div className="col">
          <div className="with-mascot">
            <div>
              <small className="muted">{t('result.weThink')}</small>
              <h2 className="res-title">{itemText(draft, t, lang) || t('unsure.noneSub')}</h2>
              <div className="row gap"><CatBadge cat={draft.cat} /><small className="muted">{t('result.material', { m: materialText(draft.material, t) })}</small></div>
            </div>
            <Mascot state={catMascot(draft.cat)} size={84} />
          </div>
          {draft.confidence !== null && (
            <div className="conf">
              <div className="row between"><small>{t('result.confidence')}</small><b className="green">{draft.confidence}%</b></div>
              <div className="bar"><i style={{ width: `${draft.confidence}%` }} /></div>
              {draft.itemKey === 'result.item' && <small className="warn">{t('result.sample')}</small>}
            </div>
          )}
          <p className="label">{t('result.notRight')}</p>
          <div className="seg">
            {cats.map((c) => (
              <button key={c} type="button" className={draft.cat === c ? 'on' : ''} onClick={() => setDraft(withCat(draft, c))}>{label(c)}</button>
            ))}
          </div>
          <div className="card tips">
            <b>{t('result.before')}</b>
            {TIPS[draft.material].map((k) => (
              <p key={k}><Check size={14} className="green" /> {t(k)}</p>
            ))}
          </div>
          <div className="row between">
            <span><b>{t('result.count')}</b><small className="muted block">{t('result.each', { kg: roundKg(draft.kg / draft.qty) })}</small></span>
            <div className="stepper small">
              <button type="button" aria-label="-" disabled={draft.qty <= 1} onClick={() => count(draft.qty - 1)}><Minus size={18} /></button>
              <b>{draft.qty}</b>
              <button type="button" aria-label="+" onClick={() => count(draft.qty + 1)}><Plus size={18} /></button>
            </div>
          </div>
          <div className="grid2">
            <div className="stat"><small className="muted">{t('result.estWeight')}</small><b>≈ {draft.kg} kg</b></div>
            <div className="stat"><small className="muted">{t('result.co2')}</small><b>{co2 ? `≈ ${co2} kg` : '—'}</b></div>
          </div>
        </div>}
      </div>
    </Screen>
  )
}

/** What the photo screen passes to the two screens below. Empty for a sample result */
type AiState = { confidence?: number; names?: Names; guesses?: Guess[] }

/* 05 AI unsure · follow-up */
export function AIUnsure() {
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const { startDraft, photo, showError } = useStore()
  const { confidence, guesses } = (useLocation().state ?? {}) as AiState
  const [pick, setPick] = useState(0)
  const { text, show } = useToast()
  const opts: { title: string; sub?: string; cat: Cat; material: Material; kg: number; item?: Key; names?: Names }[] = guesses
    ? [
        ...guesses.map((g) => ({ ...g, title: g.names[lang] })),
        // Named by the user on the next screens
        { title: t('unsure.none'), sub: t('unsure.noneSub'), cat: 'other', material: 'other', kg: 0.1 },
      ]
    : [
        { title: t('unsure.o1'), sub: t('unsure.o1s'), cat: 'recyclable', material: 'other', kg: 0.1, item: 'unsure.o1' },
        { title: t('unsure.o2'), sub: t('unsure.o2s'), cat: 'other', material: 'other', kg: 0.1, item: 'unsure.o2' },
        { title: t('unsure.o3'), sub: t('unsure.o3s'), cat: 'food', material: 'food', kg: 0.1, item: 'unsure.o3item' },
      ]
  return (
    <>
      <AIResult dim />
      <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={t('unsure.title')}>
        <div className="sheet">
          <span className="grab" />
          {(confidence || !guesses) && <span className="pill-warn">{t('unsure.pill', { n: confidence ?? 52 })}</span>}
          <div className="with-mascot">
            <div>
              <h2>{t('unsure.title')}</h2>
              <p className="muted">{t('unsure.sub')}</p>
            </div>
            <Mascot state="ai" size={76} />
          </div>
          <div className="stack">
            {opts.map((o, i) => (
              <button key={o.title} type="button" className={`opt${pick === i ? ' on' : ''}`} onClick={() => setPick(i)} aria-pressed={pick === i}>
                <span className="radio" />
                <span className="opt-tx"><b>{o.title}</b>{o.sub && <small className="muted">{o.sub}</small>}</span>
                <CatBadge cat={o.cat} />
              </button>
            ))}
          </div>
          <Btn
            onClick={() => {
              const o = opts[pick]
              if (o.cat === 'hazard') return nav('/not-for-pickup', { state: { names: o.names, guesses } })
              startDraft({ cat: o.cat, aiMaterial: o.material, material: o.material, kg: o.kg, qty: 1, confidence: null, itemKey: o.item, names: o.names })
              nav('/result')
            }}
          >
            {t('common.confirm')}
          </Btn>
          <Btn
            variant="text"
            onClick={() => {
              api.sendToReviewer({ confidence: confidence ?? guesses?.[0]?.confidence ?? 52, photo }).then(() => {
                show(t('unsure.sent'))
                window.setTimeout(() => nav('/home'), 1400)
              }, showError)
            }}
          >
            {t('unsure.reviewer')}
          </Btn>
        </div>
      </div>
      <Toast text={text} />
    </>
  )
}

/* 18 AI result · Not for pickup */
export function NotForPickup() {
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const { photo } = useStore()
  const { confidence, names, guesses } = (useLocation().state ?? {}) as AiState
  return (
    <Screen
      tabs={false}
      back
      close="/home"
      title={t('result.title')}
      footer={
        <>
          <Btn onClick={() => nav('/map?dropoff=1')}>{t('hazard.showMap')}</Btn>
          <Btn variant="text" onClick={() => nav('/unsure', { state: { guesses: guesses?.filter((g) => g.names.en !== names?.en) } })}>{t('hazard.wrong')}</Btn>
        </>
      }
    >
      <div className="cols">
        <div className="col">
          <div className="photo">{names && photo ? <img className="photo-img" src={photo} alt="" /> : <Zap size={64} strokeWidth={1.4} />}</div>
        </div>
        <div className="col">
          <small className="muted">{t('result.weThink')}</small>
          <h2 className="res-title">{names?.[lang] ?? t('hazard.item')}</h2>
          <div className="row gap"><CatBadge cat="other" /><CatBadge cat="hazard" />{(confidence || !names) && <small className="muted">{confidence ?? 91}%</small>}</div>
          <div className="alert with-mascot">
            <div>
              <b>{t('hazard.title')}</b>
              <p>{t('hazard.body')}</p>
            </div>
            <Mascot state="hazard" size={84} />
          </div>
          <div className="card">
            <b>{t('hazard.how')}</b>
            {(['hazard.s1', 'hazard.s2', 'hazard.s3'] as const).map((k, i) => (
              <p key={k} className="step"><span className="num">{i + 1}</span> {t(k)}</p>
            ))}
          </div>
        </div>
      </div>
    </Screen>
  )
}

/* 06 Write a post */
export function WritePost() {
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const { draft, setDraft, startDraft, act, busy, photo, setPhoto } = useStore()
  const [photos, setPhotos] = useState<string[]>(() => (photo ? [photo] : []))
  const cycle: Cat[] = ['recyclable', 'food', 'other']
  const [title, setTitle] = useState(draft.itemKey === 'result.item' ? t('post.p1.title') : itemText(draft, t, lang))
  const [door, setDoor] = useState(true)
  const [qty, setQty] = useState(String(draft.qty))
  const [kg, setKg] = useState(String(draft.kg))
  const [kgTyped, setKgTyped] = useState(false)
  const [win, setWin] = useState(DEFAULT_WINDOW)
  const [spot, setSpot] = useState<Spot | null>(null)
  const valid = spot !== null && title.trim() !== '' && Number(qty) >= 1 && Number(kg) >= 0.01
  return (
    <Screen
      tabs={false}
      back
      title={t('write.title')}
      footer={
        <Btn
          disabled={!valid || busy}
          onClick={async () => {
            if (!spot) return
            const body = { title: title.trim(), cat: draft.cat, material: draft.material, qty: Number(qty), kg: Number(kg), windowIdx: 0, windowFrom: win.from, windowTo: win.to, door, photos, ...spot }
            if (!(await act('resident', () => api.createPost('resident', body)))) return
            startDraft(null)
            setPhoto(null)
            nav('/pickups')
          }}
        >
          {t('write.submit')}
        </Btn>
      }
    >
      <div className="cols">
        <div className="col">
          <PhotoPicker photos={photos} onChange={setPhotos}>
            <span className="ph ai"><span className="ai-mini">AI</span><MaterialIcon material={draft.material} size={22} /></span>
          </PhotoPicker>
          <p className="note"><ShieldCheck size={14} /> {t('write.photoHint')}</p>
          <label className="field">
            <span>{t('write.fTitle')}</span>
            <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <div className="field">
            <span>{t('write.fCategory')}</span>
            <div className="cat-row">
              <CatBadge cat={draft.cat} />
              <small className="muted">{draft.confidence !== null && draft.material === draft.aiMaterial ? t('write.setByAi', { m: materialText(draft.material, t) }) : materialText(draft.material, t)}</small>
              <button type="button" className="link" onClick={() => setDraft(withCat(draft, cycle[(cycle.indexOf(draft.cat) + 1) % cycle.length]))}>{t('common.change')}</button>
            </div>
          </div>
          <div className="grid2">
            <label className="field">
              <span>{t('write.fQty')}</span>
              <input inputMode="numeric" value={qty} onChange={(e) => {
                const n = e.target.value.replace(/\D/g, '').slice(0, 4)
                setQty(n)
                // The weight follows the count until the user types a weight
                if (!kgTyped && Number(n) >= 1) setKg(String(Math.round((draft.kg / draft.qty) * Number(n) * 1000) / 1000))
              }} />
            </label>
            <label className="field">
              <span>{t('write.fWeight')}</span>
              <input inputMode="decimal" value={kg} onChange={(e) => {
                setKgTyped(true)
                setKg(cleanDecimal(e.target.value))
              }} />
            </label>
          </div>
        </div>
        <div className="col">
          <div className="field">
            <span>{t('write.fWindow')}</span>
            <div className="window-row">
              <select aria-label={t('write.from')} value={win.from} onChange={(e) => {
                const from = e.target.value
                setWin({ from, to: win.to > from ? win.to : halfHours(from, '23:30')[1] })
              }}>
                {halfHours('05:00', '22:30').map((x) => <option key={x}>{x}</option>)}
              </select>
              <span aria-hidden>–</span>
              <select aria-label={t('write.to')} value={win.to} onChange={(e) => setWin({ ...win, to: e.target.value })}>
                {halfHours(win.from, '23:00').slice(1).map((x) => <option key={x}>{x}</option>)}
              </select>
            </div>
            <small className="muted">{t('write.windowHint')}</small>
          </div>
          <AddressField label={t('write.fSpot')} spot={spot} onChange={setSpot} />
          <p className="note"><ShieldCheck size={14} /> {t('write.approx')}</p>
          <div className="row between toggle-row">
            <span><b>{t('write.door')}</b><small className="muted block">{t('write.doorSub')}</small></span>
            <button type="button" role="switch" aria-checked={door} className={`switch${door ? ' on' : ''}`} onClick={() => setDoor(!door)} />
          </div>
        </div>
      </div>
    </Screen>
  )
}
