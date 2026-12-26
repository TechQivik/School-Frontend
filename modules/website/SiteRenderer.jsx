// Renders a school website (header, menus, sections, sidebar, footer). Used by the public site (/site/:code)
// and by the page builder canvas (editor mode), so the preview matches what goes live.
import { Fragment, createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { API_BASE } from '../../api/client'
import './site.css'

const Ctx = createContext({})
const useSite = () => useContext(Ctx)

export const mediaSrc = v => {
  const s = String(v || '')
  if (!s) return ''
  if (s.startsWith('media:')) return `${API_BASE}/public/site-media/${s.slice(6)}`
  if (s.startsWith('/public/')) return API_BASE + s
  return /^https?:\/\//.test(s) ? s : ''
}
const lines = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean)
const fmtDate = d => { const x = d ? new Date(d) : null; return x && !isNaN(x) ? x.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : String(d || '') }
const youtubeId = u => (String(u || '').match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/) || [])[1] || ''

export function useFonts(theme) {
  useEffect(() => {
    const fams = [...new Set([theme?.font, theme?.headingFont].filter(Boolean))]
    if (!fams.length) return
    const id = 'ws-fonts-' + fams.join('-').replace(/\s/g, '')
    if (document.getElementById(id)) return
    const l = document.createElement('link'); l.id = id; l.rel = 'stylesheet'
    l.href = `https://fonts.googleapis.com/css2?${fams.map(f => `family=${encodeURIComponent(f)}:wght@400;600;700;800`).join('&')}&display=swap`
    document.head.appendChild(l)
  }, [theme?.font, theme?.headingFont])
}

function A({ to, children, className, newTab, ...rest }) {
  const { base, editor } = useSite()
  const s = String(to || '')
  let href = s
  if (!s) href = base || '/'
  else if (s.startsWith('/') && !s.startsWith('//')) href = s.startsWith('/apply/') || s.startsWith('/privacy/') ? s : `${base}${s === '/home' ? '' : s}`
  else if (!/^(https?:|mailto:|tel:|#)/i.test(s)) href = `${base}/${s}`
  const ext = /^https?:/i.test(s)
  return <a href={href} className={className} target={newTab || ext ? '_blank' : undefined} rel={ext ? 'noopener noreferrer' : undefined} onClick={editor ? e => e.preventDefault() : undefined} {...rest}>{children}</a>
}
const Img = ({ src, alt = '', className, style }) => { const u = mediaSrc(src); return u ? <img src={u} alt={alt} className={className} style={style} loading="lazy" /> : <div className={`ws-ph ${className || ''}`} style={style} aria-hidden="true" /> }
const Btn = ({ label, link, ghost }) => label ? <A to={link} className={`ws-btn ${ghost ? 'ghost' : ''}`}>{label}</A> : null
const Head = ({ c, center }) => (c.eyebrow || c.title || c.subtitle) ? <div className={`ws-head ${center ? 'center' : ''}`}>{c.eyebrow && <div className="ws-eyebrow">{c.eyebrow}</div>}{c.title && <h2>{c.title}</h2>}{c.subtitle && <p>{c.subtitle}</p>}</div> : null

function useReveal(enabled) {
  const ref = useRef(null), [seen, setSeen] = useState(!enabled)
  useEffect(() => {
    if (!enabled || !ref.current || typeof IntersectionObserver === 'undefined') { setSeen(true); return }
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { setSeen(true); io.disconnect() } }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' })
    io.observe(ref.current)
    const safety = setTimeout(() => setSeen(true), 5000)   // never leave content hidden (print, crawlers, very tall screens)
    return () => { io.disconnect(); clearTimeout(safety) }
  }, [enabled])
  return [ref, seen]
}

// ---------------------------------------------------------------- sections
function Banner({ s }) {
  const c = s.content || {}, st = s.settings || {}, yt = youtubeId(c.videoUrl)
  const bg = mediaSrc(c.image)
  if (s.style === 'split') return <div className="ws-wrap ws-split"><div className="ws-split-text"><h1>{c.title}</h1>{c.subtitle && <p className="ws-lead">{c.subtitle}</p>}<div className="ws-btns"><Btn label={c.buttonLabel} link={c.buttonLink} /><Btn label={c.button2Label} link={c.button2Link} ghost /></div></div><Img src={c.image} className="ws-split-img" alt={c.title} /></div>
  return <div className={`ws-hero ws-hero-${s.style} h-${st.height || 'lg'}`} style={bg && s.style !== 'video-bg' ? { backgroundImage: `url("${bg}")` } : undefined}>
    {s.style === 'video-bg' && (yt ? <iframe className="ws-hero-video" title="background video" src={`https://www.youtube.com/embed/${yt}?autoplay=1&mute=1&loop=1&playlist=${yt}&controls=0&showinfo=0&modestbranding=1`} allow="autoplay" /> : c.videoUrl ? <video className="ws-hero-video" src={c.videoUrl} autoPlay muted loop playsInline /> : bg ? <div className="ws-hero-video" style={{ backgroundImage: `url("${bg}")`, backgroundSize: 'cover' }} /> : null)}
    <div className="ws-hero-overlay" style={{ opacity: Math.min(85, Number(st.overlay ?? 45)) / 100 }} />
    <div className="ws-wrap ws-hero-inner"><div className={s.style === 'boxed' ? 'ws-hero-box' : ''}><h1>{c.title}</h1>{c.subtitle && <p className="ws-lead">{c.subtitle}</p>}<div className="ws-btns"><Btn label={c.buttonLabel} link={c.buttonLink} /><Btn label={c.button2Label} link={c.button2Link} ghost /></div></div></div>
  </div>
}
function Slider({ s }) {
  const slides = (s.content?.slides || []).filter(x => x.image || x.title), st = s.settings || {}
  const [i, setI] = useState(0), n = slides.length
  useEffect(() => { if (!st.autoplay || n < 2) return; const t = setInterval(() => setI(x => (x + 1) % n), Math.max(2, Number(st.interval) || 5) * 1000); return () => clearInterval(t) }, [st.autoplay, st.interval, n])
  if (!n) return <div className="ws-wrap ws-empty">Add slides</div>
  if (s.style === 'cards') return <div className="ws-wrap"><div className="ws-hscroll">{slides.map((x, k) => <div key={k} className="ws-slidecard"><Img src={x.image} alt={x.title} /><div><h3>{x.title}</h3>{x.subtitle && <p>{x.subtitle}</p>}<Btn label={x.buttonLabel} link={x.buttonLink} /></div></div>)}</div></div>
  return <div className={`ws-slider ws-slider-${s.style} h-${st.height || 'lg'}`}>
    <div className="ws-slides" style={s.style === 'slide' ? { transform: `translateX(-${i * 100}%)` } : undefined}>
      {slides.map((x, k) => <div key={k} className={`ws-slide ${k === i ? 'on' : ''}`} style={mediaSrc(x.image) ? { backgroundImage: `url("${mediaSrc(x.image)}")` } : undefined}>
        <div className="ws-hero-overlay" style={{ opacity: 0.42 }} />
        <div className={`ws-wrap ws-slide-text pos-${st.textPosition || 'left'}`}><h1>{x.title}</h1>{x.subtitle && <p className="ws-lead">{x.subtitle}</p>}<Btn label={x.buttonLabel} link={x.buttonLink} /></div>
      </div>)}
    </div>
    {n > 1 && <><button className="ws-arrow l" aria-label="Previous slide" onClick={() => setI((i - 1 + n) % n)}>‹</button><button className="ws-arrow r" aria-label="Next slide" onClick={() => setI((i + 1) % n)}>›</button>
      <div className="ws-dots">{slides.map((_, k) => <button key={k} aria-label={`Slide ${k + 1}`} className={k === i ? 'on' : ''} onClick={() => setI(k)} />)}</div></>}
  </div>
}
function TextSec({ s }) {
  const c = s.content || {}, center = s.settings?.align === 'center'
  const body = <div className={center ? 'center' : ''}><Head c={{ eyebrow: c.eyebrow, title: c.title }} center={center} />{lines(c.text).map((p, k) => <p key={k} className="ws-p">{p}</p>)}<Btn label={c.buttonLabel} link={c.buttonLink} /></div>
  if (s.style === 'columns') return <div className="ws-wrap"><Head c={{ eyebrow: c.eyebrow, title: c.title }} center={center} /><div className="ws-cols2"><div>{lines(c.text).map((p, k) => <p key={k} className="ws-p">{p}</p>)}</div><div>{lines(c.text2).map((p, k) => <p key={k} className="ws-p">{p}</p>)}</div></div></div>
  if (s.style === 'text-only' || !c.image) return <div className="ws-wrap ws-narrow">{body}</div>
  return <div className={`ws-wrap ws-media ${s.style === 'image-left' ? 'rev' : ''}`}>{body}<Img src={c.image} className="ws-media-img" alt={c.title} /></div>
}
function Features({ s }) {
  const c = s.content || {}, cols = s.settings?.columns || '4'
  return <div className="ws-wrap"><Head c={c} center /><div className={`ws-grid g${cols} ws-feat-${s.style}`}>{(c.items || []).map((x, k) => <div key={k} className="ws-feat">
    {s.style === 'image-cards' ? <Img src={x.image} className="ws-feat-img" alt={x.title} /> : <div className="ws-feat-icon">{x.icon || '★'}</div>}
    <h3>{x.title}</h3>{x.text && <p>{x.text}</p>}</div>)}</div></div>
}
function Portfolio({ s }) {
  const c = s.content || {}, items = c.items || [], cats = [...new Set(items.map(x => x.category).filter(Boolean))]
  const [cat, setCat] = useState(''), shown = cat ? items.filter(x => x.category === cat) : items
  return <div className="ws-wrap"><Head c={c} center />
    {s.style === 'filter' && cats.length > 1 && <div className="ws-filter"><button className={!cat ? 'on' : ''} onClick={() => setCat('')}>All</button>{cats.map(x => <button key={x} className={cat === x ? 'on' : ''} onClick={() => setCat(x)}>{x}</button>)}</div>}
    <div className={s.style === 'masonry' ? `ws-masonry c${s.settings?.columns || 4}` : `ws-grid g${s.settings?.columns || 4}`}>{shown.map((x, k) => <A key={k} to={x.link || undefined} className={`ws-port ws-port-${s.style}`}><Img src={x.image} alt={x.title} /><div className="ws-port-cap"><b>{x.title}</b>{x.category && <small>{x.category}</small>}{s.style === 'cards' && x.text && <p>{x.text}</p>}</div></A>)}</div></div>
}
function Carousel({ s }) {
  const c = s.content || {}, items = c.items || [], st = s.settings || {}, per = Number(st.perView) || 3
  const [i, setI] = useState(0), max = Math.max(0, items.length - per)
  useEffect(() => { if (!st.autoplay || s.style === 'ticker' || max < 1) return; const t = setInterval(() => setI(x => (x >= max ? 0 : x + 1)), 3500); return () => clearInterval(t) }, [st.autoplay, max, s.style])
  if (s.style === 'ticker') return <div className="ws-wrap"><Head c={c} center /><div className="ws-ticker"><div className={`ws-ticker-track ${st.direction === 'right' ? 'rev' : ''}`}>{[...items, ...items].map((x, k) => <div key={k} className="ws-tick"><Img src={x.image} alt={x.title} />{x.title && <span>{x.title}</span>}</div>)}</div></div></div>
  return <div className="ws-wrap"><Head c={c} center /><div className={`ws-car ws-car-${s.style}`} style={{ '--per': per }}>
    <div className="ws-car-track" style={{ transform: `translateX(-${i * (100 / per)}%)` }}>{items.map((x, k) => <A key={k} to={x.link || undefined} className={`ws-car-item ${s.style === 'centered' && k === i + Math.floor(per / 2) ? 'mid' : ''}`}><Img src={x.image} alt={x.title} />{s.style !== 'logos' && x.title && <b>{x.title}</b>}{s.style === 'cards' && x.text && <p>{x.text}</p>}</A>)}</div>
    {max > 0 && <><button className="ws-arrow l" aria-label="Previous" onClick={() => setI(Math.max(0, i - 1))}>‹</button><button className="ws-arrow r" aria-label="Next" onClick={() => setI(Math.min(max, i + 1))}>›</button></>}
  </div></div>
}
function Gallery({ s }) {
  const c = s.content || {}, st = s.settings || {}
  const all = (c.source === 'EVENTS' ? s.erp || [] : (c.images || [])).filter(x => x.image).slice(0, Number(st.limit) || 48)
  const albums = [...new Set(all.map(x => x.album).filter(Boolean))]
  const [album, setAlbum] = useState(''), [open, setOpen] = useState(-1)
  const list = album ? all.filter(x => x.album === album) : all
  if (!all.length) return <div className="ws-wrap"><Head c={c} center /><p className="ws-empty">{c.source === 'EVENTS' ? 'Event photos will appear here.' : 'Add images'}</p></div>
  return <div className="ws-wrap"><Head c={c} center />
    {s.style === 'albums' && albums.length > 1 && <div className="ws-filter"><button className={!album ? 'on' : ''} onClick={() => setAlbum('')}>All</button>{albums.map(a => <button key={a} className={album === a ? 'on' : ''} onClick={() => setAlbum(a)}>{a}</button>)}</div>}
    <div className={s.style === 'masonry' ? `ws-masonry c${st.columns || 4}` : s.style === 'justified' ? 'ws-justified' : `ws-grid g${st.columns || 4} ws-gal-grid`}>
      {list.map((x, k) => <button key={k} className="ws-gal" onClick={() => setOpen(k)}><Img src={x.image} alt={x.caption || ''} />{x.caption && <span>{x.caption}</span>}</button>)}
    </div>
    {open >= 0 && <div className="ws-lightbox" role="dialog" onClick={() => setOpen(-1)}><button className="ws-arrow l" onClick={e => { e.stopPropagation(); setOpen((open - 1 + list.length) % list.length) }}>‹</button><img src={mediaSrc(list[open]?.image)} alt={list[open]?.caption || ''} /><button className="ws-arrow r" onClick={e => { e.stopPropagation(); setOpen((open + 1) % list.length) }}>›</button>{list[open]?.caption && <p>{list[open].caption}</p>}</div>}
  </div>
}
function Video({ s }) {
  const c = s.content || {}, id = youtubeId(c.url)
  const frame = id ? <div className="ws-video"><iframe title={c.title || 'video'} src={`https://www.youtube.com/embed/${id}`} allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" /></div> : <div className="ws-video ws-ph"><span>Add a YouTube link</span></div>
  if (s.style === 'split') return <div className="ws-wrap ws-media"><div><Head c={{ title: c.title }} />{lines(c.text).map((p, k) => <p key={k} className="ws-p">{p}</p>)}</div>{frame}</div>
  return <div className="ws-wrap ws-narrow"><Head c={{ title: c.title, subtitle: c.text }} center />{frame}</div>
}
function Counter({ to, run, animate }) {
  const [v, setV] = useState(animate ? 0 : to)
  useEffect(() => { if (!animate) { setV(to); return } if (!run) return; let raf, t0; const step = t => { t0 ??= t; const p = Math.min(1, (t - t0) / 1400); setV(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(step) }; raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf) }, [to, run, animate])
  return v.toLocaleString('en-IN')
}
function Counters({ s, seen }) {
  const c = s.content || {}
  return <div className="ws-wrap"><Head c={c} center /><div className={`ws-grid g4 ws-count-${s.style}`}>{(c.items || []).map((x, k) => <div key={k} className="ws-count">
    {s.style !== 'plain' && x.icon && <div className="ws-count-icon">{x.icon}</div>}
    <div className="ws-count-num"><Counter to={Number(x.value) || 0} run={seen} animate={s.settings?.animate !== false} />{x.suffix}</div><div className="ws-count-label">{x.label}</div></div>)}</div></div>
}
const Stars = ({ n }) => n ? <div className="ws-stars" aria-label={`${n} stars`}>{'★'.repeat(Math.max(0, Math.min(5, n)))}</div> : null
function Testimonials({ s }) {
  const c = s.content || {}, items = c.items || [], [i, setI] = useState(0)
  useEffect(() => { if (s.style !== 'slider' || s.settings?.autoplay === false || items.length < 2) return; const t = setInterval(() => setI(x => (x + 1) % items.length), 6000); return () => clearInterval(t) }, [s.style, items.length, s.settings?.autoplay])
  const card = (x, k) => <figure key={k} className="ws-quote"><Stars n={Number(x.rating)} /><blockquote>“{x.text}”</blockquote><figcaption>{mediaSrc(x.image) && <Img src={x.image} className="ws-avatar" alt={x.name} />}<div><b>{x.name}</b><small>{x.role}</small></div></figcaption></figure>
  if (s.style === 'slider') return <div className="ws-wrap ws-narrow"><Head c={c} center />{items[i] && card(items[i], i)}<div className="ws-dots static">{items.map((_, k) => <button key={k} aria-label={`Testimonial ${k + 1}`} className={k === i ? 'on' : ''} onClick={() => setI(k)} />)}</div></div>
  return <div className="ws-wrap"><Head c={c} center /><div className={s.style === 'wall' ? 'ws-masonry c3' : 'ws-grid g3'}>{items.map(card)}</div></div>
}
function News({ s }) {
  const c = s.content || {}
  const erp = c.source === 'MANUAL' ? [] : (s.erp || []).map(e => ({ ...e, date: e.date, title: e.type === 'HOLIDAY' ? `${e.title} (holiday)` : e.title }))
  const items = [...(c.source === 'EVENTS' ? [] : (c.items || []).filter(x => x.title)), ...erp]
  if (!items.length) return <div className="ws-wrap"><Head c={c} center /><p className="ws-empty">News and events will appear here.</p></div>
  const card = (x, k, big) => <article key={k} className={`ws-news ${big ? 'big' : ''}`}>{s.style !== 'list' && s.style !== 'timeline' && <Img src={x.image} alt={x.title} className="ws-news-img" />}<div><time>{fmtDate(x.date)}</time><h3>{x.link ? <A to={x.link}>{x.title}</A> : x.title}</h3>{x.text && <p>{x.text}</p>}</div></article>
  if (s.style === 'featured') return <div className="ws-wrap"><Head c={c} /><div className="ws-featured">{card(items[0], 0, true)}<div className="ws-news-list">{items.slice(1, 5).map((x, k) => card(x, k + 1))}</div></div></div>
  return <div className="ws-wrap"><Head c={c} center={s.style === 'cards'} /><div className={s.style === 'cards' ? 'ws-grid g3' : s.style === 'timeline' ? 'ws-timeline' : 'ws-news-list'}>{items.map((x, k) => card(x, k))}</div></div>
}
function Faculty({ s }) {
  const c = s.content || {}, items = c.source === 'MANUAL' ? (c.items || []) : (s.erp || [])
  if (!items.length) return <div className="ws-wrap"><Head c={c} center /><p className="ws-empty">{c.source === 'MANUAL' ? 'Add profiles' : 'Tick "Show on website" for staff in Staff to list them here.'}</p></div>
  const card = (x, k) => <div key={k} className={`ws-staff ws-staff-${s.style}`}><Img src={x.image} alt={x.name} className="ws-staff-img" /><div><b>{x.name}</b>{x.role && <small>{x.role}</small>}{x.text && <p>{x.text}</p>}</div></div>
  return <div className="ws-wrap"><Head c={c} center /><div className={s.style === 'list' ? 'ws-news-list' : s.style === 'carousel' ? 'ws-hscroll' : `ws-grid g${s.settings?.columns || 4}`}>{items.map(card)}</div></div>
}
function EnquiryForm({ type, classes, compact }) {
  const { code, editor } = useSite()
  const [v, setV] = useState({ name: '', phone: '', email: '', childName: '', className: '', message: '', website: '' }), [msg, setMsg] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const set = k => e => setV(o => ({ ...o, [k]: e.target.value }))
  const submit = async e => {
    e.preventDefault(); if (editor) return; setErr(''); setBusy(true)
    try { const r = await fetch(`${API_BASE}/public/site/${code}/enquiry`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...v, type, page: window.location.pathname }) }); const j = await r.json(); if (!r.ok) throw new Error(j.message || 'Could not send'); setMsg(j.message); setV(o => ({ ...o, name: '', phone: '', email: '', childName: '', message: '' })) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  if (msg) return <div className="ws-form-done">✓ {msg}</div>
  return <form className={`ws-form ${compact ? 'compact' : ''}`} onSubmit={submit}>
    <input required placeholder={type === 'ADMISSION' ? 'Parent name *' : 'Your name *'} value={v.name} onChange={set('name')} />
    <input required inputMode="tel" placeholder="Mobile number *" value={v.phone} onChange={set('phone')} />
    {type === 'ADMISSION' && <><input placeholder="Child's name" value={v.childName} onChange={set('childName')} />
      <select value={v.className} onChange={set('className')}><option value="">Class applying for</option>{lines(classes).map(x => <option key={x}>{x}</option>)}</select></>}
    <input type="email" placeholder="E-mail" value={v.email} onChange={set('email')} />
    <textarea rows={3} placeholder="Message" value={v.message} onChange={set('message')} />
    <input className="ws-hp" tabIndex={-1} autoComplete="off" value={v.website} onChange={set('website')} aria-hidden="true" />
    {err && <p className="ws-form-err">{err}</p>}
    <button className="ws-btn" disabled={busy}>{editor ? 'Form works on the live site' : busy ? 'Sending…' : type === 'ADMISSION' ? 'Send enquiry' : 'Send message'}</button>
  </form>
}
function Admission({ s }) {
  const c = s.content || {}, { onlineAdmission } = useSite()
  const btn = c.useOnlineForm && onlineAdmission ? <A to={onlineAdmission} className="ws-btn">{c.buttonLabel || 'Apply online'}</A> : <a href="#enquiry" className="ws-btn" onClick={e => { e.preventDefault(); document.getElementById(`enq-${s.id}`)?.scrollIntoView({ behavior: 'smooth' }) }}>{c.buttonLabel || 'Enquire now'}</a>
  if (s.style === 'cta-banner') return <div className="ws-wrap ws-cta"><div><h2>{c.title}</h2>{c.text && <p>{c.text}</p>}</div>{c.useOnlineForm && onlineAdmission ? btn : <div id={`enq-${s.id}`} className="ws-cta-form"><EnquiryForm type="ADMISSION" classes={c.classes} compact /></div>}</div>
  if (s.style === 'form') return <div className="ws-wrap ws-narrow" id={`enq-${s.id}`}><Head c={{ title: c.title, subtitle: c.text }} center />{c.useOnlineForm && onlineAdmission && <div className="center" style={{ marginBottom: 16 }}>{btn}</div>}<EnquiryForm type="ADMISSION" classes={c.classes} /></div>
  return <div className="ws-wrap ws-media"><div><Head c={{ title: c.title }} />{lines(c.text).map((p, k) => <p key={k} className="ws-p">{p}</p>)}{c.useOnlineForm && onlineAdmission && btn}<Img src={c.image} className="ws-media-img sm" alt="" /></div><div id={`enq-${s.id}`} className="ws-card"><EnquiryForm type="ADMISSION" classes={c.classes} /></div></div>
}
function MapFrame({ q, type = 'm', zoom = 15, tall }) {
  if (!q) return <div className={`ws-map ws-ph ${tall ? 'tall' : ''}`}><span>Add the school address in Design → Contact</span></div>
  return <iframe className={`ws-map ${tall ? 'tall' : ''}`} title="map" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://maps.google.com/maps?q=${encodeURIComponent(q)}&t=${type}&z=${Math.max(3, Math.min(20, Number(zoom) || 15))}&output=embed`} />
}
function ContactDetails() {
  const { contact = {}, social = {} } = useSite()
  return <ul className="ws-contact">{contact.address && <li><span>📍</span>{contact.address}</li>}{contact.phone && <li><span>📞</span><a href={`tel:${contact.phone}`}>{contact.phone}</a></li>}{contact.email && <li><span>✉️</span><a href={`mailto:${contact.email}`}>{contact.email}</a></li>}{contact.hours && <li><span>🕘</span>{contact.hours}</li>}{social.whatsapp && <li><span>💬</span><a href={`https://wa.me/${social.whatsapp.length === 10 ? '91' + social.whatsapp : social.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp us</a></li>}</ul>
}
function Contact({ s }) {
  const c = s.content || {}, { contact = {} } = useSite(), q = contact.mapQuery || contact.address
  if (s.style === 'cards') return <div className="ws-wrap"><Head c={{ title: c.title, subtitle: c.text }} center /><div className="ws-grid g3 ws-contact-cards">{contact.address && <div className="ws-card"><div className="ws-feat-icon">📍</div><h3>Visit</h3><p>{contact.address}</p></div>}{contact.phone && <div className="ws-card"><div className="ws-feat-icon">📞</div><h3>Call</h3><p><a href={`tel:${contact.phone}`}>{contact.phone}</a></p></div>}{contact.email && <div className="ws-card"><div className="ws-feat-icon">✉️</div><h3>E-mail</h3><p><a href={`mailto:${contact.email}`}>{contact.email}</a></p></div>}</div>{c.showForm !== false && <div className="ws-narrow" style={{ marginTop: 28 }}><EnquiryForm type="CONTACT" /></div>}</div>
  if (s.style === 'form') return <div className="ws-wrap ws-narrow"><Head c={{ title: c.title, subtitle: c.text }} center /><EnquiryForm type="CONTACT" /></div>
  return <div className="ws-wrap ws-media"><div><Head c={{ title: c.title, subtitle: c.text }} /><ContactDetails />{s.style === 'details' ? null : c.showForm !== false && <EnquiryForm type="CONTACT" />}</div>{s.style === 'details' || s.style === 'form-map' ? <MapFrame q={q} tall /> : null}</div>
}
function MapSec({ s }) {
  const c = s.content || {}, st = s.settings || {}, { contact = {} } = useSite(), q = c.query || contact.mapQuery || contact.address
  if (s.style === 'full') return <div>{c.title && <div className="ws-wrap"><Head c={{ title: c.title }} center /></div>}<MapFrame q={q} type={st.mapType} zoom={st.zoom} tall /></div>
  if (s.style === 'card') return <div className="ws-mapcard"><MapFrame q={q} type={st.mapType} zoom={st.zoom} tall /><div className="ws-card ws-mapcard-box"><h3>{c.title}</h3><ContactDetails /></div></div>
  return <div className="ws-wrap ws-media"><div><Head c={{ title: c.title }} /><ContactDetails /></div><MapFrame q={q} type={st.mapType} zoom={st.zoom} /></div>
}
function Faq({ s }) {
  const c = s.content || {}, items = c.items || []
  const item = (x, k) => <details key={k} className="ws-faq"><summary>{x.q}</summary><p>{x.a}</p></details>
  return <div className="ws-wrap ws-narrow"><Head c={c} center />{s.style === 'two-column' ? <div className="ws-cols2"><div>{items.filter((_, k) => k % 2 === 0).map(item)}</div><div>{items.filter((_, k) => k % 2).map(item)}</div></div> : items.map(item)}</div>
}
function Docs({ s }) {
  const c = s.content || {}
  return <div className="ws-wrap ws-narrow"><Head c={c} />{<div className={s.style === 'cards' ? 'ws-grid g3' : 'ws-doclist'}>{(c.items || []).map((x, k) => <a key={k} className="ws-doc" href={mediaSrc(x.file) || undefined} target="_blank" rel="noopener noreferrer"><span>📄</span><div><b>{x.title}</b>{x.text && <small>{x.text}</small>}</div><span className="ws-doc-dl">{mediaSrc(x.file) ? 'Download' : 'File not added'}</span></a>)}</div>}</div>
}
function Links({ s }) {
  const c = s.content || {}
  return <div className="ws-wrap"><Head c={{ title: c.title }} /><div className={s.style === 'buttons' ? 'ws-btns col' : 'ws-links'}>{(c.items || []).map((x, k) => <A key={k} to={x.link} className={s.style === 'buttons' ? 'ws-btn' : ''}>{x.label}</A>)}</div></div>
}
const RENDER = { BANNER: Banner, SLIDER: Slider, TEXT: TextSec, FEATURES: Features, PORTFOLIO: Portfolio, CAROUSEL: Carousel, GALLERY: Gallery, VIDEO: Video, COUNTERS: Counters, TESTIMONIALS: Testimonials, NEWS_EVENTS: News, FACULTY: Faculty, ADMISSION: Admission, CONTACT: Contact, MAP: MapSec, FAQ: Faq, DOCUMENTS: Docs, LINKS: Links }
const FULL = new Set(['BANNER', 'SLIDER'])

export function Section({ s, selected, onSelect, onHover }) {
  const { editor } = useSite()
  const d = s.design || {}, C = RENDER[s.component]
  const [ref, seen] = useReveal(!editor && d.animation && d.animation !== 'none')
  if (!C) return null
  const bgKey = ['primary', 'secondary', 'accent', 'soft', 'dark'].includes(d.background) ? d.background : ''
  const style = { ...(d.background && !bgKey ? { background: d.background } : {}), ...(d.textColor ? { color: d.textColor } : {}), ...(mediaSrc(d.bgImage) ? { backgroundImage: `linear-gradient(rgba(0,0,0,.45),rgba(0,0,0,.45)),url("${mediaSrc(d.bgImage)}")`, backgroundSize: 'cover', backgroundPosition: 'center', color: '#fff' } : {}) }
  return <section ref={ref} id={d.anchor || undefined} style={style} data-section={s.id}
    className={['ws-sec', `ws-c-${s.component.toLowerCase()}`, FULL.has(s.component) ? 'ws-flush' : `ws-pad-${d.paddingY || 'md'}`, bgKey && `ws-bg-${bgKey}`, d.fullWidth && 'ws-full', d.hideMobile && 'ws-hide-m', d.hideDesktop && 'ws-hide-d', !editor && d.animation && d.animation !== 'none' && `ws-anim ws-anim-${d.animation} ${seen ? 'in' : ''}`, selected && 'ws-selected', editor && 'ws-editable'].filter(Boolean).join(' ')}
    onClick={editor && onSelect ? e => { e.stopPropagation(); onSelect(s.id) } : undefined} onMouseEnter={onHover ? () => onHover(s.id) : undefined}>
    <C s={s} seen={seen} />
  </section>
}

// ---------------------------------------------------------------- header / footer
function NavItems({ items, menuStyle, onNavigate }) {
  const [open, setOpen] = useState(-1)
  return <ul className={`ws-nav ws-nav-${menuStyle || 'underline'}`}>{(items || []).map((m, k) => <li key={k} className={m.children?.length ? 'has-sub' : ''} onMouseLeave={() => setOpen(-1)}>
    <A to={m.href === '' ? '' : m.external ? m.href : `/${m.href}`} newTab={m.newTab} onClick={m.children?.length ? e => { if (window.matchMedia('(hover: none)').matches) { e.preventDefault(); setOpen(open === k ? -1 : k) } } : onNavigate} onMouseEnter={() => setOpen(k)}>{m.label}{m.children?.length ? ' ▾' : ''}</A>
    {!!m.children?.length && <ul className={`ws-sub ${open === k ? 'open' : ''}`}>{m.children.map((c, j) => <li key={j}><A to={c.external ? c.href : `/${c.href}`} newTab={c.newTab} onClick={onNavigate}>{c.label}</A></li>)}</ul>}
  </li>)}</ul>
}
function Social() {
  const { social = {} } = useSite()
  const list = [['facebook', 'f'], ['instagram', '◎'], ['youtube', '▶'], ['x', '𝕏'], ['linkedin', 'in']].filter(([k]) => social[k])
  return list.length ? <div className="ws-social">{list.map(([k, ic]) => <a key={k} href={social[k]} target="_blank" rel="noopener noreferrer" aria-label={k}>{ic}</a>)}</div> : null
}
function Logo() {
  const { theme = {}, schoolName } = useSite()
  return <A to="" className="ws-logo">{mediaSrc(theme.logoUrl) ? <img src={mediaSrc(theme.logoUrl)} alt={schoolName} /> : <span className="ws-logo-mark">{String(schoolName || 'S').split(/\s+/).map(w => w[0]).slice(0, 2).join('')}</span>}<span className="ws-logo-name">{schoolName}</span></A>
}
export function SiteHeader() {
  const { header = {}, menus = {}, contact = {}, editor } = useSite()
  const [open, setOpen] = useState(false), [scrolled, setScrolled] = useState(false)
  useEffect(() => { if (editor) return; const f = () => setScrolled(window.scrollY > 40); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f) }, [editor])
  const style = header.style || 'classic', cta = header.buttonLabel ? <A to={header.buttonLink} className="ws-btn sm">{header.buttonLabel}</A> : null
  const nav = <NavItems items={menus.header} menuStyle={header.menuStyle} onNavigate={() => setOpen(false)} />
  const items = menus.header || [], half = Math.ceil(items.length / 2)
  return <>
    {(style === 'topbar' || header.showTopBar && style === 'transparent') && (contact.phone || contact.email) && <div className="ws-topbar"><div className="ws-wrap"><span>{contact.phone && <a href={`tel:${contact.phone}`}>📞 {contact.phone}</a>}{contact.email && <a href={`mailto:${contact.email}`}>✉️ {contact.email}</a>}</span><Social /></div></div>}
    <header className={`ws-header ws-h-${style} ${header.sticky !== false && !editor ? 'sticky' : ''} ${scrolled ? 'scrolled' : ''} ${open ? 'open' : ''}`}>
      <div className="ws-wrap ws-header-in">
        {style === 'split' ? <><div className="ws-split-nav"><NavItems items={items.slice(0, half)} menuStyle={header.menuStyle} /></div><Logo /><div className="ws-split-nav"><NavItems items={items.slice(half)} menuStyle={header.menuStyle} />{cta}</div></>
          : style === 'centered' ? <div className="ws-center-head"><Logo /><div className="ws-center-nav">{nav}{cta}</div></div>
            : <><Logo /><div className="ws-header-nav">{style !== 'minimal' && nav}{cta}</div></>}
        <button className={`ws-burger ${style === 'minimal' ? 'always' : ''}`} aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><span /><span /><span /></button>
      </div>
      <div className="ws-drawer">{nav}{cta}</div>
    </header>
  </>
}
export function SiteFooter() {
  const { footer = {}, menus = {}, contact = {}, schoolName, theme = {}, onlineAdmission } = useSite()
  const style = footer.style || 'columns', year = new Date().getFullYear()
  const copy = <div className="ws-copy">{footer.text || `© ${year} ${schoolName}`}<span> · Website by Smart School AI</span></div>
  const links = <ul className="ws-flinks">{(menus.footer || []).map((m, k) => <li key={k}><A to={m.href === '' ? '' : m.external ? m.href : `/${m.href}`}>{m.label}</A></li>)}</ul>
  if (style === 'simple') return <footer className="ws-footer ws-f-simple"><div className="ws-wrap ws-f-row">{copy}{links}<Social /></div></footer>
  if (style === 'centered') return <footer className="ws-footer ws-f-centered"><div className="ws-wrap"><Logo />{links}<Social />{copy}</div></footer>
  return <footer className={`ws-footer ws-f-${style}`}>
    {style === 'cta' && <div className="ws-f-cta"><div className="ws-wrap"><h3>Admissions are open</h3><A to={onlineAdmission || '/admissions'} className="ws-btn">Apply now</A></div></div>}
    <div className="ws-wrap ws-f-cols">
      <div><Logo /><p className="ws-f-about">{theme.tagline || ''}</p><Social /></div>
      <div><h4>Quick links</h4>{links}</div>
      <div><h4>Contact</h4><ContactDetails /></div>
      {style === 'dark' && footer.showMap !== false && (contact.mapQuery || contact.address) ? <div><MapFrame q={contact.mapQuery || contact.address} /></div> : <div><h4>Visit us</h4><p className="ws-f-about">{contact.hours || 'Mon – Sat, 8:30 am – 4:00 pm'}</p></div>}
    </div>
    <div className="ws-wrap">{copy}</div>
  </footer>
}

/** Whole site: header + page (with optional sidebar) + footer. */
export default function SiteRenderer({ site, page, code, editor = false, selectedId, onSelect, device, onBlankClick, sidebarSlot, renderSection }) {
  useFonts(site?.theme)
  const t = site?.theme || {}
  const ctx = useMemo(() => ({ ...site, code, editor, base: `/site/${code}` }), [site, code, editor])
  const vars = { '--ws-primary': t.primary || '#1447e6', '--ws-secondary': t.secondary || '#0f172a', '--ws-accent': t.accent || '#f59e0b', '--ws-bg': t.bg || '#fff', '--ws-text': t.text || '#0f172a', '--ws-radius': `${t.radius ?? 12}px`, '--ws-font': `'${t.font || 'Inter'}', system-ui, sans-serif`, '--ws-hfont': `'${t.headingFont || t.font || 'Inter'}', system-ui, sans-serif` }
  const sec = (s) => renderSection ? <Fragment key={s.id}>{renderSection(s)}</Fragment> : <Section key={s.id} s={s} selected={s.id === selectedId} onSelect={onSelect} />
  const hasSide = page && page.layout !== 'FULL' && (page.sidebar?.length || sidebarSlot)
  const firstFull = FULL.has(page?.sections?.[0]?.component)
  return <Ctx.Provider value={ctx}>
    <div className={`ws ws-device-${device || 'auto'} ${firstFull ? 'ws-first-hero' : ''}`} style={vars} onClick={onBlankClick}>
      <SiteHeader />
      <main className="ws-main">
        {!hasSide ? (page?.sections || []).map(sec)
          : <><div className="ws-heading-flush">{(page.sections || []).filter((s, i) => i === 0 && FULL.has(s.component)).map(sec)}</div>
            <div className={`ws-wrap ws-with-side ${page.layout === 'SIDEBAR_LEFT' ? 'left' : ''}`}>
              <div className="ws-side-main">{(page.sections || []).filter((s, i) => !(i === 0 && FULL.has(s.component))).map(sec)}</div>
              <aside className="ws-side">{sidebarSlot || (page.sidebar || []).map(sec)}</aside>
            </div></>}
        {!page?.sections?.length && editor && <div className="ws-wrap ws-empty" style={{ padding: 60 }}>This page is empty. Add a section from the left.</div>}
      </main>
      <SiteFooter />
    </div>
  </Ctx.Provider>
}
