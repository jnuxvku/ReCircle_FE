import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Bell, Camera, Check, Copy, Leaf, Recycle, Search, ShieldCheck, Truck, User, Home as HomeIcon } from 'lucide-react'
import { Btn, CatBadge, Chip, MaterialIcon, RoleCards, Screen, Toast, useToast } from '../components'
import { Empty, Mascot, catMascot } from '../Mascot'
import { useI18n } from '../i18n'
import { MAX_NAME, initials } from '../nickname'
import { useData, useStore } from '../store'
import { agoText, dayText, postTitle } from '../helpers'
import { api, type GuideItem, type ReviewQueue } from '../api'
import { co2Of, roundKg, type Cat, type Pickup, type Post, type Status } from '../data'
import { clock } from '../logic'
import { ChangeTimeSheet } from '../when'
import type { Key } from '../i18n/en'

/* Notifications (built from the current demo state) */
export function Notifications() {
  const { t } = useI18n()
  const { mine, pickups, impact } = useData()
  const list: { id: string; icon: 'bell' | 'truck' | 'leaf' | 'mascot'; text: string }[] = []
  if (impact.confirmedCo2 > 0) list.push({ id: 'confirmed', icon: 'leaf', text: t('notif.confirmed', { co2: impact.confirmedCo2 }) })
  mine
    .filter((p) => p.status === 'reserved' && p.pickup)
    .forEach((p) => list.push({ id: p.id, icon: 'bell', text: t(p.pickup!.status === 'waiting' ? 'notif.request' : 'notif.reserved', { name: p.pickup!.collector, t: `${dayText(p.pickup!.date, t)} ${p.pickup!.time}` }) }))
  pickups
    .filter((p) => p.status === 'confirmed')
    .forEach((p) => list.push({ id: p.postId, icon: 'truck', text: t('notif.pickup', { t: `${dayText(p.date, t)} ${p.time}` }) }))
  list.push({ id: 'tip', icon: 'bell', text: t('notif.tip') })
  list.push({ id: 'welcome', icon: 'mascot', text: t('notif.welcome') })
  return (
    <Screen back title={t('notif.title')}>
      <ul className="notif-list">
        {list.length === 0 && <li className="muted">{t('notif.empty')}</li>}
        {list.map((n) => (
          <li key={n.id}>
            <span className="thumb xs">{n.icon === 'mascot' ? <Mascot size={26} /> : n.icon === 'truck' ? <Truck size={16} /> : n.icon === 'leaf' ? <Leaf size={16} /> : <Bell size={16} />}</span>
            <span className="grow">{n.text}</span>
          </li>
        ))}
      </ul>
    </Screen>
  )
}

/* 17 My shares · Status (resident) */
const STEPS: { key: Key; at: Status[] }[] = [
  { key: 'shares.posted', at: ['posted', 'reserved', 'pickedUp', 'recycled'] },
  { key: 'shares.reserved', at: ['reserved', 'pickedUp', 'recycled'] },
  { key: 'shares.pickedUp', at: ['pickedUp', 'recycled'] },
  { key: 'shares.recycled', at: ['recycled'] },
]

export function MyShares() {
  const { t } = useI18n()
  const nav = useNavigate()
  const { act, busy } = useStore()
  const { mine } = useData()
  const [tab, setTab] = useState<'active' | 'done'>('active')
  const waiting = (p: Post) => p.pickup?.status === 'waiting'
  // requests that need an answer come first
  const active = mine.filter((p) => p.status === 'posted' || p.status === 'reserved').sort((a, b) => Number(waiting(b)) - Number(waiting(a)))
  const done = mine.filter((p) => !(p.status === 'posted' || p.status === 'reserved'))
  const when = (k: Pickup) => `${dayText(k.date, t)} ${k.time}`
  const { text, show } = useToast()
  const [changing, setChanging] = useState<string | null>(null)
  const closeSheet = useCallback(() => setChanging(null), [])
  const change = active.find((p) => p.id === changing && p.pickup)
  const reservedOne = active.find((p) => p.status === 'reserved')
  const list = tab === 'active' ? active : done
  return (
    <>
    <Screen
      title={t('shares.title')}
      right={<button type="button" className="icon-btn" aria-label="Notifications" onClick={() => nav('/notifications')}><Bell size={20} /></button>}
    >
      {reservedOne?.pickup && (
        <div className="banner-mint big">
          <Bell size={16} />
          <span>{t('shares.notice', { name: reservedOne.pickup.collector, item: postTitle(reservedOne, t), when: when(reservedOne.pickup) })}</span>
        </div>
      )}
      <div className="seg">
        <button type="button" className={tab === 'active' ? 'on' : ''} onClick={() => setTab('active')}>{t('shares.active', { n: active.length })}</button>
        <button type="button" className={tab === 'done' ? 'on' : ''} onClick={() => setTab('done')}>{t('shares.done', { n: done.length })}</button>
      </div>
      <div className="stack cards">
        {list.length === 0 && <Empty>{t('shares.empty')}</Empty>}
        {list.map((p) => (
          <article key={p.id} className="card share" onClick={() => (tab === 'done' ? nav(`/picked-up/${p.id}`) : undefined)}>
            <div className="row gap start">
              <span className="thumb sm"><MaterialIcon material={p.material} size={22} /></span>
              <span className="grow">
                <b>{postTitle(p, t)}</b>
                <span className="row gap"><CatBadge cat={p.cat} /><small className="muted">{t('shares.posted2', { t: agoText(p, t) })}</small></span>
              </span>
            </div>
              <ol className="progress">
                {STEPS.map((s, i) => {
                  const on = s.at.includes(p.status)
                  const cur = on && !(STEPS[i + 1]?.at.includes(p.status))
                  return (
                    <li key={s.key} className={`${on ? 'on' : ''}${cur ? ' cur' : ''}`}>
                      <i>{on && !cur && <Check size={10} />}</i>
                      <small>{t(s.key)}</small>
                    </li>
                  )
                })}
              </ol>
            {p.status === 'reserved' && p.pickup && (
              <>
                <div className="collector">
                  <span className="avatar">{initials(p.pickup.collector)}</span>
                  <span><b>{p.pickup.collector}</b><small className="muted block">{p.pickup.collectorPickups > 0 ? t('shares.collectorMeta', { when: when(p.pickup), n: p.pickup.collectorPickups }) : t('shares.collectorNew', { when: when(p.pickup) })}</small></span>
                </div>
                {p.pickup.message && <p className="msg">“{p.pickup.message}”</p>}
                {p.pickup.status === 'waiting' && (
                  <>
                    <p className="msg">{t('shares.waitingYou')}</p>
                    <Btn disabled={busy} onClick={() => void act('resident', () => api.confirmPickup('resident', p.id))}>{t('shares.confirm')}</Btn>
                  </>
                )}
                <div className="grid2">
                  <button type="button" className="btn btn-ghost sm" disabled={busy} onClick={() => setChanging(p.id)}>{t('shares.changeTime')}</button>
                  <button type="button" className="btn btn-outline sm" disabled={busy} onClick={() => void act('resident', () => api.cancelPickup('resident', p.id))}>{t('shares.cancel')}</button>
                </div>
              </>
            )}
            {p.status === 'posted' && (
              <>
                <p className="badge badge-wait wide-b">{t('shares.waitingCollector')}</p>
                <small className="muted">{t('shares.savedBy', { n: p.saves })}</small>
              </>
            )}
          </article>
        ))}
      </div>
      <Toast text={text} />
    </Screen>
    {change?.pickup && (
      <ChangeTimeSheet
        windowIdx={change.windowIdx}
        current={change.pickup}
        busy={busy}
        onClose={closeSheet}
        onSave={({ date, time }) =>
          void act('resident', () => api.reschedule('resident', change.id, { date, time })).then((ok) => {
            if (!ok) return
            closeSheet()
            show(t('when.saved'))
          })
        }
      />
    )}
    </>
  )
}

/* 16 Picked up · Resident */
export function PickedUp() {
  const { t } = useI18n()
  const nav = useNavigate()
  const { id } = useParams()
  const { getPost, routeStops, role, act, busy } = useStore()
  const p = getPost(id ?? '')
  const k = p?.pickup
  if (!p || !k?.completedAt) return <Screen close title="">—</Screen>
  const final = k.finalKg !== undefined && k.measured !== false
  const kg = k.finalKg ?? k.kg ?? p.kg
  const when = clock(k.completedAt)
  const co2 = roundKg(k.finalCo2 ?? co2Of(p.material, kg))
  const next = routeStops.find((r) => !r.done)
  // the collector goes on with the route; the resident is done
  const done = role === 'resident' || final ? '/impact' : next ? `/pickup/${next.post.id}/complete` : '/dropoff'
  return (
    <Screen
      tabs={false}
      close="/home"
      title=""
      className="pickedup"
      footer={
        <>
          <Btn onClick={() => nav(done)}>{t('common.done')}</Btn>
          <Btn variant="text" onClick={() => nav('/snap')}>{t('picked.another')}</Btn>
        </>
      }
    >
      <div className="cols">
        <div className="col">
          {role === 'collector' && <p className="preview-tag">{t('picked.preview')}</p>}
          <Mascot state="done" size={150} className="big-mascot" />
          <h2 className="center">{t('picked.title')}</h2>
          <p className="center muted">{t('picked.body', { name: k.collector, item: postTitle(p, t), t: when })}</p>
          <div className="grid2">
            <div className="stat center"><b className="green big">{kg} kg</b><small className="muted">{t('picked.recycled')}</small></div>
            <div className="stat center"><b className="green big">{co2} kg</b><small className="muted">{t('picked.co2')}</small></div>
          </div>
          <p className="muted center small">{t(final ? 'picked.noteFinal' : 'picked.note')}</p>
        </div>
        <div className="col">
          <div className="card">
            <b>{t('picked.goes')}</b>
            <div className="timeline">
              <div><span className="ic on"><HomeIcon size={14} /></span><span><b>{t('picked.s1')}</b><small className="muted block">{t('picked.s1s', { t: when })}</small></span></div>
              <div><span className="ic on"><Truck size={14} /></span><span><b>{k.collector}</b><small className="muted block">{t('picked.s2s')}</small></span></div>
              <div><span className={`ic${final ? ' on' : ''}`}><Recycle size={14} /></span><span><b>{t('picked.s3')}</b><small className="muted block">{t('picked.s3s')}</small></span></div>
            </div>
          </div>
          <p className="label">{t('picked.thanks', { name: k.collector })}</p>
          <div className="chips">
            {(['onTime', 'friendly', 'careful'] as const).map((tag) => (
              <Chip key={tag} active={k.thanks === tag} disabled={role !== 'resident' || busy} onClick={() => void act('resident', () => api.thank('resident', p.id, tag))}>{t(`picked.${tag}`)}</Chip>
            ))}
          </div>
        </div>
      </div>
    </Screen>
  )
}

/* 11 My impact · Carbon */
export function Impact() {
  const { t } = useI18n()
  const nav = useNavigate()
  const { impact, name } = useData()
  const weekly = impact.weekly
  const maxW = Math.max(1, ...weekly)
  const mats = (['cardboard', 'pet', 'paper', 'alu'] as const).map((m) => ({ key: `impact.${m}` as Key, kg: impact.byMaterial[m] }))
  const maxM = Math.max(1, ...mats.map((m) => m.kg))
  const items = impact.items
  const grams = impact.co2 > 0 && impact.co2 < 1
  return (
    <Screen
      title={t('impact.title')}
      right={<span className="pill-sel">{t('impact.period')}</span>}
      className="impact"
    >
      <div className="cols">
        <div className="col">
          <section className="co2-card">
            <span className="co2-mascot"><Mascot state={items > 0 ? 'done' : 'default'} size={68} /></span>
            <small><Leaf size={13} /> {t('impact.co2')}</small>
            <p className="co2-num">{grams ? Math.round(impact.co2 * 1000) : impact.co2.toFixed(1)}<span> {grams ? 'g' : 'kg'}</span></p>
            <small>{t('impact.calc')}</small>
            <small className={`co2-state${impact.confirmed ? ' ok' : ''}`}>{impact.confirmed ? <><Check size={12} /> {t('impact.confNote')}</> : t(items === 0 ? 'impact.none' : 'impact.estNote')}</small>
          </section>
          <div className="grid3">
            <div className="stat"><b>{items}</b><small className="muted">{t('impact.items')}</small></div>
            <div className="stat"><b>{impact.kg} kg</b><small className="muted">{t('impact.recycled')}</small></div>
            <div className="stat"><b>{impact.points}</b><small className="muted">{t('impact.points')}</small></div>
          </div>
          <div className="card">
            <div className="row between"><b>{t('impact.weekly')}</b><small className="muted">kg</small></div>
            <div className="bars" role="img" aria-label={t('impact.weekly')}>
              {weekly.map((v, i) => (
                <span key={i} className="bar-col">
                  {i === weekly.length - 1 && <small className="green">{v}</small>}
                  <i className={i === weekly.length - 1 ? 'cur' : ''} style={{ height: `${Math.max(v > 0 ? 10 : 2, (v / maxW) * 100)}%` }} />
                  <small className="muted">W{i + 1}</small>
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="col">
          <p className="label">{t('impact.byMaterial')}</p>
          <ul className="mats">
            {mats.map((m) => (
              <li key={m.key}>
                <div className="row between"><span>{t(m.key)}</span><b>{m.kg} kg</b></div>
                <div className="bar"><i style={{ width: `${(m.kg / maxM) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
          <div className="demo-tools">
            <button type="button" className="link" onClick={() => nav('/account')}>{t('account.title')} · {name}</button>
            <button type="button" className="link" onClick={() => nav('/admin')}>{t('impact.admin')}</button>
          </div>
        </div>
      </div>
    </Screen>
  )
}

/* My account: a nickname and a recovery code, nothing personal */
export function Account() {
  const { t } = useI18n()
  const { role, setRole, act, busy, reload, showError } = useStore()
  const { name } = useData()
  const { text, show } = useToast()
  const [draft, setDraft] = useState(name)
  const [typed, setTyped] = useState('')
  const [code, setCode] = useState(() => api.recoveryCode())
  useEffect(() => setDraft(name), [name])
  const next = draft.trim()
  return (
    <Screen back title={t('account.title')} tabs={false}>
      <div className="cols">
        <div className="col">
          <div className="giver">
            <span className="avatar">{initials(name)}</span>
            <span><b>{name}</b><small className="muted block">{t(`role.${role}`)}</small></span>
          </div>
          <p className="label">{t('role.now')}</p>
          <RoleCards value={role} onPick={setRole} />
          <small className="muted">{t('role.each')}</small>
          <label className="field">
            <span>{t('account.nickname')}</span>
            <input value={draft} maxLength={MAX_NAME} onChange={(e) => setDraft(e.target.value)} />
          </label>
          <p className="note"><ShieldCheck size={14} /> {t('account.private')}</p>
          <Btn disabled={busy || !next || next === name} onClick={() => void act(role, () => api.rename(role, next)).then((ok) => ok && show(t('account.saved')))}>{t('common.save')}</Btn>
        </div>
        {code && (
          <div className="col">
            <div className="card">
              <b>{t('account.code')}</b>
              <small className="muted">{t('account.codeSub')}</small>
              <output className="code">{code}</output>
              <Btn variant="ghost" onClick={() => void navigator.clipboard?.writeText(code).then(() => show(t('account.copied')), () => {})}><Copy size={16} /> {t('account.copy')}</Btn>
            </div>
            <div className="card">
              <label className="field">
                <span>{t('account.restore')}</span>
                <input value={typed} placeholder="XXXXX-XXXXX-XXXXX-XXXXX" autoCapitalize="characters" autoComplete="off" spellCheck={false} onChange={(e) => setTyped(e.target.value)} />
              </label>
              <small className="muted">{t('account.restoreSub')}</small>
              <Btn
                variant="outline"
                disabled={!typed.trim()}
                onClick={() =>
                  void api.restore(typed).then(() => {
                    setTyped('')
                    setCode(api.recoveryCode())
                    reload()
                    show(t('account.restored'))
                  }, showError)
                }
              >
                {t('account.restoreBtn')}
              </Btn>
            </div>
          </div>
        )}
      </div>
      <Toast text={text} />
    </Screen>
  )
}

/* 12 Admin · Review AI */
export function Admin() {
  const { t } = useI18n()
  const { text, show } = useToast()
  const { showError, clearAll, addSamples, busy } = useStore()
  const [asking, setAsking] = useState(false)
  const [locked, setLocked] = useState(() => api.adminLocked())
  const [password, setPassword] = useState('')
  const [tab, setTab] = useState<'low' | 'user' | 'all'>('low')
  const [queue, setQueue] = useState<ReviewQueue | null>(null)
  const [labels, setLabels] = useState<Record<string, Cat>>({})
  const load = useCallback(
    () =>
      api.reviews().then(setQueue, (e: unknown) => {
        showError(e)
        setLocked(api.adminLocked()) // the password was changed on the server
      }),
    [showError],
  )
  useEffect(() => {
    if (!locked) void load()
  }, [locked, load])
  const decide = (id: string, body: { correct: boolean; label?: Cat }, done: Key) =>
    api.decideReview(id, body).then((q) => {
      setQueue(q)
      show(t(done))
    }, showError)
  const visible = (queue?.items ?? []).filter((c) => (tab === 'low' ? c.confidence < 70 : tab === 'user' ? c.answered : true))
  if (locked)
    return (
      <Screen back title={t('admin.lockTitle')} tabs={false}>
        <form
          className="stack narrow"
          onSubmit={(e) => {
            e.preventDefault()
            api.unlockAdmin(password).then(() => setLocked(false), showError)
          }}
        >
          <p className="muted">{t('admin.lockBody')}</p>
          <label className="field">
            <span>{t('admin.password')}</span>
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <button type="submit" className="btn btn-primary" disabled={!password}>{t('admin.open')}</button>
        </form>
      </Screen>
    )
  return (
    <Screen back title={t('admin.title')} tabs={false}>
      <div className="grid3">
        <div className="stat"><b>{queue?.pending ?? '–'}</b><small className="muted">{t('admin.pending')}</small></div>
        <div className="stat"><b className="green">{queue && queue.accuracy !== null ? `${queue.accuracy}%` : '–'}</b><small className="muted">{t('admin.accuracy')}</small></div>
        <div className="stat"><b>{queue?.reviewed ?? '–'}</b><small className="muted">{t('admin.reviewed')}</small></div>
      </div>
      <div className="seg">
        <button type="button" className={tab === 'low' ? 'on' : ''} onClick={() => setTab('low')}>{t('admin.tLow')}</button>
        <button type="button" className={tab === 'user' ? 'on' : ''} onClick={() => setTab('user')}>{t('admin.tUser')}</button>
        <button type="button" className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>{t('admin.tAll')}</button>
      </div>
      <div className="stack cards">
        {queue && visible.length === 0 && <Empty state="done">{t('admin.empty')}</Empty>}
        {visible.map((c) => {
          const relabel = c.confidence < 70 && !c.answered
          const label = labels[c.id] ?? 'other'
          return (
            <article key={c.id} className={`card rev${relabel ? ' flag' : ''}`}>
              <div className="row gap start">
                <span className="thumb sm">{c.photo ? <img className="thumb-img" src={c.photo} alt="" /> : <MaterialIcon material={c.material} size={22} />}</span>
                <span className="grow">
                  <small className="muted">{t('admin.aiSays')}</small>
                  <b className="block">{t(c.titleKey ?? 'admin.sent')}</b>
                  <span className="row gap"><CatBadge cat={c.cat} /><small className="warn">{t('admin.sure', { n: c.confidence })}</small></span>
                </span>
              </div>
              {c.answered && <p className="answer"><User size={13} /> {t('admin.answered')}</p>}
              {relabel ? (
                <div className="row gap">
                  <select className="grow" value={label} onChange={(e) => setLabels({ ...labels, [c.id]: e.target.value as Cat })} aria-label={t('admin.label', { x: '' })}>
                    {(['recyclable', 'food', 'other'] as const).map((x) => <option key={x} value={x}>{t('admin.label', { x: t(`cat.${x}`) })}</option>)}
                  </select>
                  <Btn variant="primary" className="sm-btn" onClick={() => void decide(c.id, { correct: label === c.cat, label }, 'admin.saved')}>{t('common.save')}</Btn>
                </div>
              ) : (
                <div className="grid2">
                  <button type="button" className="btn btn-mint sm" onClick={() => void decide(c.id, { correct: true }, 'admin.marked')}>{t('admin.correct')}</button>
                  <button type="button" className="btn btn-ghost sm" onClick={() => void decide(c.id, { correct: false }, 'admin.saved')}>{t('admin.wrong')}</button>
                </div>
              )}
            </article>
          )
        })}
      </div>
      <div className="demo-tools">
        <button type="button" className="link" disabled={busy} onClick={() => void addSamples().then((ok) => {
            if (!ok) return
            show(t('demo.added'))
            void load()
          })}>{t('demo.addSamples')}</button>
        {asking ? (
          <div className="row between">
            <small>{t('demo.sure')}</small>
            <span className="row gap">
              <button type="button" className="link" onClick={() => setAsking(false)}>{t('demo.keep')}</button>
              <button type="button" className="link warn" onClick={clearAll}>{t('demo.delete')}</button>
            </span>
          </div>
        ) : (
          <button type="button" className="link" onClick={() => setAsking(true)}>{t('demo.clearAll')}</button>
        )}
      </div>
      <Toast text={text} />
    </Screen>
  )
}

/* 19 Sorting guide · Search */
export function Guide() {
  const { t, lang } = useI18n()
  const nav = useNavigate()
  const { showError } = useStore()
  const [q, setQ] = useState('')
  const [items, setItems] = useState<GuideItem[] | null>(null)
  useEffect(() => {
    let current = true
    const timer = window.setTimeout(
      () => {
        api.guide(q, lang).then(
          (r) => current && setItems(r),
          (e: unknown) => current && showError(e),
        )
      },
      q ? 150 : 0, // wait for a pause in typing
    )
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [q, lang, showError])
  const tile = (cls: string, label: Key, sub: Key, cat: Cat) => (
    <div className={`g-tile ${cls}`}><Mascot state={catMascot(cat)} size={64} /><b>{t(label)}</b><small>{t(sub)}</small></div>
  )
  return (
    <Screen back title={t('guide.title')} tabs={false} footer={<Btn onClick={() => nav('/map?dropoff=1')}>{t('guide.showMap')}</Btn>}>
      <div className="cols">
        <div className="col">
          <div className="searchbar light"><Search size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('guide.search')} aria-label={t('guide.search')} /><button type="button" className="icon-btn bare" onClick={() => nav('/snap')} aria-label="Camera"><Camera size={18} /></button></div>
          <div className="grid3">
            {tile('rec', 'cat.recyclable', 'guide.recSub', 'recyclable')}
            {tile('food', 'cat.food', 'guide.foodSub', 'food')}
            {tile('oth', 'cat.other', 'guide.otherSub', 'other')}
          </div>
          <p className="label">{t('guide.confusing')}</p>
          <div className="chips wrap">
            {(['guide.c1', 'guide.c2', 'guide.c3', 'guide.c4', 'guide.c5', 'guide.c6', 'guide.c7', 'guide.c8'] as const).map((k) => (
              <button key={k} type="button" className={`chip${q === t(k) ? ' active' : ''}`} onClick={() => setQ(q === t(k) ? '' : t(k))}>{t(k)}</button>
            ))}
          </div>
        </div>
        <div className="col">
          <div className="row between"><p className="label">{t('guide.common')}</p><small className="muted">{t('guide.commonNote')}</small></div>
          <ul className="common">
            {items?.length === 0 && <li><Empty>{t('guide.noResult')}</Empty></li>}
            {items?.map((c) => (
              <li key={c.id}>
                <span className="thumb xs"><MaterialIcon material={c.material} size={16} /></span>
                <span className="grow"><b>{c.name}</b><small className="muted block">{c.tip}</small></span>
                <CatBadge cat={c.cat} />
              </li>
            ))}
          </ul>
          <div className="row between"><p className="label">{t('guide.dropoff')}</p><small className="muted">{t('common.sample')}</small></div>
          <ul className="common">
            {(['d1', 'd2'] as const).map((d) => (
              <li key={d}>
                <span className="thumb xs"><Search size={14} /></span>
                <span className="grow"><b>{t(`guide.${d}` as Key)}</b><small className="muted block">{t(`guide.${d}s` as Key)}</small></span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Screen>
  )
}

