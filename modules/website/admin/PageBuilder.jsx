// Visual page builder: sections list (drag to reorder) · live canvas (desktop / tablet / phone) · settings for the selected section.
// Changes autosave as a draft; "Publish" makes them live. Static websites can only change words and pictures.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Eye, EyeOff, GripVertical, Lock, Monitor, Plus, Redo2, Smartphone, Sparkles, Tablet, Trash2, Undo2 } from 'lucide-react'
import { AiPageDialog, AiSectionDialog } from './ai'
import { api } from '../../../api/client'
import { Modal } from '../../../components/common/ui'
import SiteRenderer from '../SiteRenderer'
import { Field, ImageField, StatusChip, useWebsite } from './shared'

const uid = () => `s_${Math.random().toString(36).slice(2, 10)}`
const BGS = [['', 'None'], ['soft', 'Soft tint'], ['primary', 'Main colour'], ['secondary', 'Dark colour'], ['accent', 'Accent'], ['dark', 'Near black']]
const DEVICES = [['desktop', Monitor, '100%'], ['tablet', Tablet, '820px'], ['mobile', Smartphone, '390px']]

export default function PageBuilder() {
  const { id } = useParams()
  const nav = useNavigate()
  const { data, err: loadErr } = useWebsite()
  const [page, setPage] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState('')
  const [secs, setSecs] = useState([]), [side, setSide] = useState([]), [sel, setSel] = useState(null), [area, setArea] = useState('main')
  const [device, setDevice] = useState('desktop'), [saving, setSaving] = useState(''), [adding, setAdding] = useState(null), [tab, setTab] = useState('content'), [aiSec, setAiSec] = useState(false), [aiPage, setAiPage] = useState(false)
  const hist = useRef({ past: [], future: [] }), dirty = useRef(false), timer = useRef(null), drag = useRef(null)
  const isStatic = data?.access?.type === 'STATIC'

  useEffect(() => { api(`/school/website/pages/${id}`).then(r => { const p = r.data.page; setPage(p); setSecs(p.draft?.sections || []); setSide(p.draft?.sidebar || []); setSel(p.draft?.sections?.[0]?.id || null) }).catch(e => setErr(e.message)) }, [id])

  const save = useCallback(async (s = secs, sd = side, extra = {}) => {
    setSaving('Saving…'); setErr('')
    try { const r = await api(`/school/website/pages/${id}`, { method: 'PUT', body: { sections: s, sidebar: sd, ...extra } }); setPage(p => ({ ...p, ...r.data.page })); dirty.current = false; setSaving('Draft saved'); return true }
    catch (e) { setErr(e.message); setSaving('Not saved'); return false }
  }, [id, secs, side])
  // Autosave 1.5 s after the last change.
  useEffect(() => { if (!dirty.current) return; clearTimeout(timer.current); timer.current = setTimeout(() => save(), 1500); return () => clearTimeout(timer.current) }, [secs, side, save])
  useEffect(() => { const h = e => { if (dirty.current) { e.preventDefault(); e.returnValue = '' } }; window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h) }, [])

  const commit = (nextSecs, nextSide = side) => { hist.current.past.push({ secs, side }); if (hist.current.past.length > 60) hist.current.past.shift(); hist.current.future = []; dirty.current = true; setSecs(nextSecs); setSide(nextSide) }
  const undo = () => { const h = hist.current; if (!h.past.length) return; h.future.push({ secs, side }); const p = h.past.pop(); dirty.current = true; setSecs(p.secs); setSide(p.side) }
  const redo = () => { const h = hist.current; if (!h.future.length) return; h.past.push({ secs, side }); const p = h.future.pop(); dirty.current = true; setSecs(p.secs); setSide(p.side) }
  useEffect(() => { const k = e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { e.preventDefault(); e.shiftKey ? redo() : undo() } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) })

  const list = area === 'side' ? side : secs
  const setList = next => area === 'side' ? commit(secs, next) : commit(next, side)
  const selected = [...secs, ...side].find(s => s.id === sel)
  const selArea = side.some(s => s.id === sel) ? 'side' : 'main'
  const update = (patch) => { const f = l => l.map(s => (s.id === sel ? { ...s, ...patch } : s)); selArea === 'side' ? commit(secs, f(side)) : commit(f(secs), side) }
  const comp = selected && data?.catalog?.components?.[selected.component]

  const move = (arr, i, d, isSide) => { const a = [...arr]; const [x] = a.splice(i, 1); a.splice(i + d, 0, x); isSide ? commit(secs, a) : commit(a, side) }
  const remove = (arr, i, isSide) => { const a = arr.filter((_, j) => j !== i); isSide ? commit(secs, a) : commit(a, side); setSel(a[Math.max(0, i - 1)]?.id || null) }
  const dup = (arr, i, isSide) => { const a = [...arr]; a.splice(i + 1, 0, { ...JSON.parse(JSON.stringify(arr[i])), id: uid() }); isSide ? commit(secs, a) : commit(a, side) }
  const add = (code, style) => {
    const c = data.catalog.components[code]
    const s = { id: uid(), component: code, style, content: JSON.parse(JSON.stringify(c.defaults || {})), settings: { ...(c.defaultSettings || {}) }, design: { animation: 'fade-up', paddingY: 'md' } }
    const target = adding?.area === 'side' ? side : secs, at = adding?.at ?? target.length
    const next = [...target]; next.splice(at, 0, s)
    adding?.area === 'side' ? commit(secs, next) : commit(next, side)
    setSel(s.id); setTab('content'); setAdding(null)
  }
  const onDrop = (arr, to, isSide) => { const from = drag.current; drag.current = null; if (from == null || from.isSide !== isSide || from.i === to) return; const a = [...arr]; const [x] = a.splice(from.i, 1); a.splice(to > from.i ? to - 1 : to, 0, x); isSide ? commit(secs, a) : commit(a, side) }

  const publish = async () => { if (dirty.current && !(await save())) return; try { const r = await api(`/school/website/pages/${id}/publish`, { method: 'POST' }); setMsg(r.message); setPage(p => ({ ...p, ...r.data.page })) } catch (e) { setErr(e.message) } }
  const preview = async () => { const w = window.open('', '_blank'); if (dirty.current) await save(); try { const r = await api(`/school/website/pages/${id}/preview`); if (w) w.location.href = r.data.path; else window.open(r.data.path, '_blank') } catch (e) { w?.close(); setErr(e.message) } }
  const sitePreview = useMemo(() => data && ({ ...data.site, schoolName: data.schoolName, menus: { header: toNav(data.site.menus?.header, data.pages), footer: toNav(data.site.menus?.footer, data.pages) }, onlineAdmission: data.onlineAdmission ? `/apply/${data.code}` : '' }), [data])

  if (loadErr || (err && !page)) return <div className="panel"><p className="form-error">{loadErr || err}</p><Link to="/school/website/pages">Back to pages</Link></div>
  if (!data || !page) return <p className="muted-line">Loading the builder…</p>
  const pageForCanvas = { ...page, layout: page.layout, sections: secs, sidebar: side }
  const outline = (arr, isSide) => arr.map((s, i) => { const c = data.catalog.components[s.component]; return <div key={s.id} className={`wsa-outline-item ${sel === s.id ? 'on' : ''}`} draggable={!isStatic} onDragStart={() => { drag.current = { i, isSide } }} onDragOver={e => e.preventDefault()} onDrop={() => onDrop(arr, i, isSide)} onClick={() => { setSel(s.id); document.querySelector(`[data-section="${s.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}>
    {!isStatic && <GripVertical size={14} className="wsa-grip" />}<div className="wsa-outline-name"><b>{c?.name || s.component}</b><small>{c?.styles?.find(x => x.code === s.style)?.name || s.style}{s.design?.hideMobile ? ' · hidden on phone' : ''}</small></div>
    {!isStatic && <span className="wsa-outline-tools" onClick={e => e.stopPropagation()}><button disabled={!i} title="Move up" onClick={() => move(arr, i, -1, isSide)}><ArrowUp size={13} /></button><button disabled={i === arr.length - 1} title="Move down" onClick={() => move(arr, i, 1, isSide)}><ArrowDown size={13} /></button><button title="Duplicate" onClick={() => dup(arr, i, isSide)}><Copy size={13} /></button><button title="Delete" onClick={() => remove(arr, i, isSide)}><Trash2 size={13} /></button></span>}
  </div> })

  return <div className="wsa-builder">
    <div className="wsa-bar">
      <button className="icon-button" title="Back to pages" onClick={() => nav('/school/website/pages')}><ArrowLeft size={18} /></button>
      <div className="wsa-bar-title"><b>{page.title}</b><small>/{page.isHome ? '' : page.slug} · <StatusChip s={page.status} />{page.hasChanges && page.status === 'PUBLISHED' ? ' · unpublished changes' : ''}</small></div>
      <div className="wsa-devices">{DEVICES.map(([k, I]) => <button key={k} className={device === k ? 'on' : ''} title={k} onClick={() => setDevice(k)}><I size={16} /></button>)}</div>
      <button className="icon-button" title="Undo (Ctrl+Z)" onClick={undo} disabled={!hist.current.past.length}><Undo2 size={16} /></button>
      <button className="icon-button" title="Redo (Ctrl+Shift+Z)" onClick={redo} disabled={!hist.current.future.length}><Redo2 size={16} /></button>
      <span className="wsa-saving">{saving}</span>
      <button className="secondary-button" onClick={() => save()}>Save draft</button>
      <button className="secondary-button" onClick={preview}><Eye size={15} /> Preview</button>
      <button className="primary-button" onClick={publish} data-testid="wb-publish">Publish page</button>
    </div>
    {(err || msg) && <div className={err ? 'form-error' : 'inline-success'} style={{ margin: '8px 0' }}>{err || msg}</div>}
    {isStatic && <div className="wsa-static-note"><Lock size={14} /> Static website: you can change text, pictures and links. Ask Techqivik for a Dynamic website to add, move or restyle sections.</div>}
    <div className="wsa-work">
      <aside className="wsa-left">
        <div className="wsa-left-head"><b>Sections</b>{!isStatic && <button className="primary-button sm" data-testid="wb-add" onClick={() => setAdding({ area: 'main', at: secs.length })}><Plus size={14} /> Add</button>}</div>
        {!isStatic && <button className="wsa-ai-btn" data-testid="wb-ai-page" onClick={() => setAiPage(true)}><Sparkles size={14} /> Build this page with AI</button>}
        <div className="wsa-outline" onDragOver={e => e.preventDefault()} onDrop={() => onDrop(secs, secs.length, false)}>{outline(secs, false)}</div>
        {page.layout !== 'FULL' && <><div className="wsa-left-head" style={{ marginTop: 14 }}><b>Sidebar</b>{!isStatic && <button className="secondary-button sm" onClick={() => setAdding({ area: 'side', at: side.length })}><Plus size={14} /> Add</button>}</div>
          <div className="wsa-outline">{outline(side, true)}</div></>}
        <PageSettings page={page} data={data} isStatic={isStatic} onSave={async (b) => { const ok = await save(secs, side, b); if (ok) setMsg('Page settings saved.') }} />
      </aside>
      <div className="wsa-canvas-wrap" onClick={() => setSel(null)}>
        <div className="wsa-canvas" style={{ width: DEVICES.find(d => d[0] === device)[2] }} onClick={e => e.stopPropagation()}>
          <SiteRenderer site={sitePreview} page={pageForCanvas} code={String(data.code).toLowerCase()} editor device={device} selectedId={sel} onSelect={id2 => { setSel(id2); setTab('content') }} />
        </div>
      </div>
      <aside className="wsa-right" data-testid="wb-inspector">
        {!selected ? <div className="muted-line" style={{ padding: 16 }}>Click a section on the page or in the list to edit it.</div> : <>
          <div className="wsa-right-head"><b>{comp?.name}</b><button className="icon-button" title={selected.design?.hideMobile ? 'Show on phones' : 'Hide on phones'} disabled={isStatic} onClick={() => update({ design: { ...selected.design, hideMobile: !selected.design?.hideMobile } })}>{selected.design?.hideMobile ? <EyeOff size={15} /> : <Eye size={15} />}</button></div>
          <div className="fs-tabs wsa-tabs">{[['content', 'Content'], ['style', 'Layout'], ['design', 'Design']].map(([k, l]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
          {tab === 'content' && <div className="wsa-fields"><button className="wsa-ai-btn" data-testid="wb-ai-section" onClick={() => setAiSec(true)}><Sparkles size={14} /> Write with AI</button>{(comp?.fields || []).map(f => <Field key={f[0]} f={f} value={selected.content?.[f[0]]} pages={data.pages} onChange={v => update({ content: { ...selected.content, [f[0]]: v } })} />)}</div>}
          {tab === 'style' && <div className="wsa-fields">
            <div className="wsa-flabel">Layout style</div>
            <div className="wsa-styles">{(comp?.styles || []).map(st => <button key={st.code} type="button" disabled={isStatic || st.locked} className={selected.style === st.code ? 'on' : ''} onClick={() => update({ style: st.code })}><StyleThumb c={selected.component} s={st.code} /><span>{st.name}</span>{st.locked && <small><Lock size={11} /> Premium</small>}</button>)}</div>
            {(comp?.settings || []).map(f => <Field key={f[0]} f={f} value={selected.settings?.[f[0]]} pages={data.pages} onChange={v => update({ settings: { ...selected.settings, [f[0]]: v } })} />)}
          </div>}
          {tab === 'design' && <fieldset className="wsa-fields" disabled={isStatic}>
            <label className="wsa-field"><span className="wsa-flabel">Background</span><select className="plain-input" value={/^#/.test(selected.design?.background || '') ? 'custom' : selected.design?.background || ''} onChange={e => update({ design: { ...selected.design, background: e.target.value === 'custom' ? '#f1f5f9' : e.target.value } })}>{BGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}<option value="custom">Custom colour</option></select></label>
            {/^#/.test(selected.design?.background || '') && <label className="wsa-field"><span className="wsa-flabel">Custom colour</span><input type="color" value={selected.design.background} onChange={e => update({ design: { ...selected.design, background: e.target.value } })} /></label>}
            <label className="wsa-field"><span className="wsa-flabel">Background image</span><ImageField value={selected.design?.bgImage} onChange={v => update({ design: { ...selected.design, bgImage: v } })} /></label>
            <label className="wsa-field"><span className="wsa-flabel">Text colour</span><div style={{ display: 'flex', gap: 8 }}><input type="color" value={selected.design?.textColor || '#111111'} onChange={e => update({ design: { ...selected.design, textColor: e.target.value } })} /><button type="button" className="secondary-button sm" onClick={() => update({ design: { ...selected.design, textColor: '' } })}>Automatic</button></div></label>
            <label className="wsa-field"><span className="wsa-flabel">Space above and below</span><select className="plain-input" value={selected.design?.paddingY || 'md'} onChange={e => update({ design: { ...selected.design, paddingY: e.target.value } })}><option value="none">None</option><option value="sm">Small</option><option value="md">Medium</option><option value="lg">Large</option></select></label>
            <label className="wsa-field"><span className="wsa-flabel">Animation when it appears</span><select className="plain-input" value={selected.design?.animation || 'none'} onChange={e => update({ design: { ...selected.design, animation: e.target.value } })}>{data.catalog.animations.map(([v, l, locked]) => <option key={v} value={v} disabled={locked}>{l}</option>)}</select></label>
            <label className="wsa-check"><input type="checkbox" checked={!!selected.design?.fullWidth} onChange={e => update({ design: { ...selected.design, fullWidth: e.target.checked } })} /> Full width (edge to edge)</label>
            <label className="wsa-check"><input type="checkbox" checked={!!selected.design?.hideMobile} onChange={e => update({ design: { ...selected.design, hideMobile: e.target.checked } })} /> Hide on phones</label>
            <label className="wsa-check"><input type="checkbox" checked={!!selected.design?.hideDesktop} onChange={e => update({ design: { ...selected.design, hideDesktop: e.target.checked } })} /> Hide on computers</label>
            <label className="wsa-field"><span className="wsa-flabel">Anchor name (link to it with #name)</span><input className="plain-input" value={selected.design?.anchor || ''} onChange={e => update({ design: { ...selected.design, anchor: e.target.value } })} /></label>
          </fieldset>}
        </>}
      </aside>
    </div>
    {adding && <AddSection catalog={data.catalog} sidebar={adding.area === 'side'} onAdd={add} onClose={() => setAdding(null)} />}
    {aiSec && selected && <AiSectionDialog section={selected} compName={comp?.name} pageTitle={page.title} site={sitePreview} code={String(data.code).toLowerCase()} about0={data.site.aiProfile?.about} onClose={() => setAiSec(false)} onApply={content => { update({ content }); setAiSec(false); setMsg('AI text added. Check it, then publish.') }} />}
    {aiPage && <AiPageDialog page={page} site={sitePreview} code={String(data.code).toLowerCase()} catalog={data.catalog} about0={data.site.aiProfile?.about} onClose={() => setAiPage(false)} onApply={(res, mode) => {
      const next = mode === 'replace' ? res.sections : [...secs, ...res.sections]; commit(next, side); setSel(res.sections[0]?.id || null); setAiPage(false)
      if (!page.seo?.title && res.seo?.title) save(next, side, { seo: { ...(page.seo || {}), ...res.seo } })
      setMsg(mode === 'replace' ? 'AI page ready. Replace the sample photos, check the words, then publish. (Undo brings back your old page.)' : 'AI sections added at the end.') }} />}
  </div>
}

function toNav(items, pages) {
  const home = new Set((pages || []).filter(p => p.isHome).map(p => p.slug))
  return (items || []).map(m => ({ label: m.label, href: m.type === 'URL' ? m.url : home.has(m.slug) ? '' : m.slug, external: m.type === 'URL', children: toNav(m.children, pages) }))
}

function PageSettings({ page, data, isStatic, onSave }) {
  const [open, setOpen] = useState(false), [v, setV] = useState({ title: page.title, slug: page.slug, layout: page.layout, seo: page.seo || {} })
  useEffect(() => { setV({ title: page.title, slug: page.slug, layout: page.layout, seo: page.seo || {} }) }, [page._id]) // eslint-disable-line
  return <div className="wsa-pageset"><button type="button" className="secondary-button" style={{ width: '100%' }} onClick={() => setOpen(!open)}>{open ? 'Hide page settings' : 'Page settings & SEO'}</button>
    {open && <div className="wsa-fields" style={{ marginTop: 10 }}>
      <label className="wsa-field"><span className="wsa-flabel">Page title</span><input className="plain-input" value={v.title} onChange={e => setV({ ...v, title: e.target.value })} /></label>
      <label className="wsa-field"><span className="wsa-flabel">Address</span><input className="plain-input" value={v.slug} disabled={isStatic || page.isHome} onChange={e => setV({ ...v, slug: e.target.value })} /></label>
      <label className="wsa-field"><span className="wsa-flabel">Layout</span><select className="plain-input" disabled={isStatic} value={v.layout} onChange={e => setV({ ...v, layout: e.target.value })}>{data.catalog.layouts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <button type="button" className="wsa-ai-btn" data-testid="wb-ai-seo" onClick={async () => { try { const r = await api('/school/website/ai/seo', { method: 'POST', body: { pageId: page._id } }); setV(o => ({ ...o, seo: { ...o.seo, title: r.data.title, description: r.data.description } })) } catch (e) { alert(e.message) } }}><Sparkles size={14} /> Write Google text with AI</button>
      <label className="wsa-field"><span className="wsa-flabel">Google title (max 70)</span><input className="plain-input" maxLength={70} value={v.seo.title || ''} onChange={e => setV({ ...v, seo: { ...v.seo, title: e.target.value } })} /></label>
      <label className="wsa-field"><span className="wsa-flabel">Google description (max 170)</span><textarea className="plain-input" rows={3} maxLength={170} value={v.seo.description || ''} onChange={e => setV({ ...v, seo: { ...v.seo, description: e.target.value } })} /></label>
      <label className="wsa-field"><span className="wsa-flabel">Share image</span><ImageField value={v.seo.image} onChange={x => setV({ ...v, seo: { ...v.seo, image: x } })} /></label>
      <button type="button" className="primary-button" onClick={() => onSave({ title: v.title, ...(isStatic || page.isHome ? {} : { slug: v.slug }), ...(isStatic ? {} : { layout: v.layout }), seo: v.seo })}>Save page settings</button>
    </div>}
  </div>
}

function AddSection({ catalog, sidebar, onAdd, onClose }) {
  const groups = {}
  for (const [k, c] of Object.entries(catalog.components)) { if (sidebar && !['LINKS', 'TEXT', 'NEWS_EVENTS', 'CONTACT', 'DOCUMENTS', 'ADMISSION', 'MAP', 'FAQ'].includes(k)) continue; (groups[c.group] ||= []).push([k, c]) }
  const [pick, setPick] = useState(null)
  return <Modal title={pick ? `Add ${catalog.components[pick].name}` : 'Add a section'} subtitle={pick ? 'Choose a layout style' : 'Choose what to add'} onClose={onClose} wide>
    {!pick ? Object.entries(groups).map(([g, items]) => <div key={g} className="wsa-addgroup"><div className="wsa-flabel">{g}</div><div className="wsa-addgrid">{items.map(([k, c]) => <button key={k} type="button" className="wsa-addcard" data-testid={`add-${k}`} onClick={() => setPick(k)}><StyleThumb c={k} s={c.styles[0].code} /><b>{c.name}</b><small>{c.styles.length} styles</small></button>)}</div></div>)
      : <><div className="wsa-addgrid">{catalog.components[pick].styles.map(st => <button key={st.code} type="button" className="wsa-addcard" disabled={st.locked} data-testid={`style-${st.code}`} onClick={() => onAdd(pick, st.code)}><StyleThumb c={pick} s={st.code} /><b>{st.name}</b>{st.locked && <small><Lock size={11} /> Premium</small>}</button>)}</div>
        <button type="button" className="secondary-button" style={{ marginTop: 12 }} onClick={() => setPick(null)}>Back</button></>}
  </Modal>
}

/** Small schematic picture of a component style (no real content needed). */
export function StyleThumb({ c, s }) {
  const b = 'var(--wsa-thumb-a, #c7d2fe)', d = 'var(--wsa-thumb-b, #6366f1)', l = '#e2e8f0'
  const box = (x, y, w, h, f = l, r = 2) => <rect x={x} y={y} width={w} height={h} rx={r} fill={f} />
  const bars = (x, y, n = 2, w = 30) => Array.from({ length: n }, (_, i) => box(x, y + i * 6, w - i * 8, 3, '#94a3b8'))
  let g
  switch (c) {
    case 'BANNER': g = s === 'split' ? <>{bars(6, 16, 3, 34)}{box(46, 8, 48, 40, b)}</> : s === 'boxed' ? <>{box(0, 0, 100, 56, b, 0)}{box(18, 14, 50, 28, '#fff')}{bars(24, 22, 2, 30)}</> : <>{box(0, 0, 100, 56, d, 0)}{box(s === 'hero-left' ? 8 : 30, 20, 40, 5, '#fff')}{box(s === 'hero-left' ? 8 : 36, 30, 28, 3, '#e0e7ff')}{box(s === 'hero-left' ? 8 : 40, 38, 20, 6, '#fbbf24')}</>; break
    case 'SLIDER': g = s === 'cards' ? <>{box(4, 10, 28, 36, b)}{box(36, 10, 28, 36, b)}{box(68, 10, 28, 36, b)}</> : <>{box(0, 0, 100, 56, d, 0)}{box(8, 22, 40, 5, '#fff')}<circle cx="44" cy="50" r="2" fill="#fff" /><circle cx="50" cy="50" r="2" fill="#fbbf24" /><circle cx="56" cy="50" r="2" fill="#fff" />{box(2, 24, 6, 8, '#fff')}{box(92, 24, 6, 8, '#fff')}</>; break
    case 'TEXT': g = s === 'columns' ? <>{bars(6, 14, 5, 40)}{bars(54, 14, 5, 40)}</> : s === 'text-only' ? bars(20, 14, 5, 60) : <>{s === 'image-left' ? box(6, 10, 40, 36, b) : box(54, 10, 40, 36, b)}{bars(s === 'image-left' ? 52 : 6, 16, 4, 40)}</>; break
    case 'FEATURES': case 'COUNTERS': g = <>{[0, 1, 2, 3].map(i => <g key={i}>{box(4 + i * 24, 12, 20, 32, s === 'icons' || s === 'plain' ? 'transparent' : '#fff')}{s === 'image-cards' ? box(4 + i * 24, 12, 20, 14, b) : <circle cx={14 + i * 24} cy={s === 'circles' ? 26 : 22} r={s === 'circles' ? 8 : 5} fill={s === 'circles' ? 'none' : d} stroke={d} />}{box(7 + i * 24, 34, 14, 3, '#94a3b8')}</g>)}</>; break
    case 'PORTFOLIO': case 'GALLERY': g = s === 'masonry' ? <>{box(4, 4, 28, 30, b)}{box(4, 37, 28, 16, b)}{box(36, 4, 28, 18, b)}{box(36, 25, 28, 28, b)}{box(68, 4, 28, 26, b)}{box(68, 33, 28, 20, b)}</> : s === 'justified' ? <>{box(4, 6, 40, 20, b)}{box(47, 6, 49, 20, b)}{box(4, 30, 55, 20, b)}{box(62, 30, 34, 20, b)}</> : <>{s === 'filter' || s === 'albums' ? <>{box(26, 3, 14, 5, d)}{box(43, 3, 14, 5, l)}{box(60, 3, 14, 5, l)}</> : null}{[0, 1, 2, 3, 4, 5, 6, 7].map(i => box(4 + (i % 4) * 24, (s === 'filter' || s === 'albums' ? 12 : 6) + Math.floor(i / 4) * 22, 20, 18, b))}</>; break
    case 'CAROUSEL': g = s === 'logos' ? [0, 1, 2, 3, 4].map(i => box(4 + i * 19, 22, 16, 10, '#cbd5e1')) : s === 'ticker' ? [0, 1, 2, 3, 4].map(i => box(-6 + i * 24, 16, 20, 22, b)) : s === 'centered' ? <>{box(6, 18, 24, 22, l)}{box(34, 10, 32, 36, b)}{box(70, 18, 24, 22, l)}</> : <>{box(6, 12, 26, 30, b)}{box(37, 12, 26, 30, b)}{box(68, 12, 26, 30, b)}</>; break
    case 'VIDEO': g = <>{s === 'split' && bars(6, 18, 3, 34)}{box(s === 'split' ? 46 : 20, 8, s === 'split' ? 48 : 60, 40, '#0f172a')}<polygon points={s === 'split' ? '66,22 66,34 76,28' : '46,20 46,36 58,28'} fill="#fff" /></>; break
    case 'TESTIMONIALS': g = s === 'slider' ? <>{box(18, 10, 64, 36, '#fff')}{bars(26, 20, 3, 48)}</> : [0, 1, 2].map(i => <g key={i}>{box(4 + i * 32, s === 'wall' ? 6 + (i % 2) * 8 : 10, 28, 36, '#fff')}{bars(8 + i * 32, 18, 3, 20)}</g>); break
    case 'NEWS_EVENTS': g = s === 'list' ? [0, 1, 2].map(i => <g key={i}>{box(6, 6 + i * 16, 14, 12, d)}{bars(24, 9 + i * 16, 1, 60)}</g>) : s === 'timeline' ? <>{box(10, 4, 2, 48, d)}{[0, 1, 2].map(i => <g key={i}><circle cx="11" cy={12 + i * 16} r="3" fill="#fbbf24" />{box(18, 8 + i * 16, 70, 10, '#fff')}</g>)}</> : s === 'featured' ? <>{box(4, 6, 50, 44, b)}{[0, 1, 2].map(i => box(58, 6 + i * 15, 38, 12, '#fff'))}</> : [0, 1, 2].map(i => <g key={i}>{box(4 + i * 32, 8, 28, 16, b)}{box(4 + i * 32, 24, 28, 20, '#fff')}</g>); break
    case 'FACULTY': g = s === 'list' ? [0, 1, 2].map(i => <g key={i}><circle cx="14" cy={12 + i * 16} r="6" fill={b} />{bars(24, 10 + i * 16, 1, 50)}</g>) : [0, 1, 2, 3].map(i => <g key={i}>{box(4 + i * 24, 8, 20, 22, b)}{box(7 + i * 24, 34, 14, 3, '#475569')}{box(9 + i * 24, 40, 10, 3, d)}</g>); break
    case 'ADMISSION': g = s === 'cta-banner' ? <>{box(0, 10, 100, 36, d, 0)}{box(8, 20, 40, 5, '#fff')}{box(70, 22, 22, 10, '#fbbf24')}</> : s === 'form' ? <>{box(26, 6, 48, 4, '#475569')}{[0, 1, 2].map(i => box(20, 16 + i * 10, 60, 7, '#fff'))}{box(30, 48, 40, 6, '#fbbf24')}</> : <>{bars(6, 14, 4, 36)}{box(50, 6, 44, 44, '#fff')}{[0, 1, 2].map(i => box(54, 12 + i * 10, 36, 6, l))}</>; break
    case 'CONTACT': case 'MAP': g = s === 'cards' ? [0, 1, 2].map(i => box(4 + i * 32, 12, 28, 30, '#fff')) : s === 'full' ? box(0, 6, 100, 44, '#bbf7d0', 0) : <>{bars(6, 14, 4, 36)}{box(50, 6, 44, 44, '#bbf7d0')}<circle cx="72" cy="26" r="4" fill="#ef4444" /></>; break
    case 'FAQ': case 'DOCUMENTS': case 'LINKS': g = [0, 1, 2, 3].map(i => box(10, 6 + i * 12, 80, 9, '#fff')); break
    default: g = box(10, 10, 80, 36, b)
  }
  return <svg className="wsa-thumb" viewBox="0 0 100 56" aria-hidden="true"><rect width="100" height="56" fill="#f8fafc" />{g}</svg>
}
