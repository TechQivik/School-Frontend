// Website workspace screens (School Admin): dashboard, templates, design, pages, menus, media, enquiries.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, Copy, ExternalLink, FileText, Globe, Home, Inbox, Layers, LayoutTemplate, Lock, Menu as MenuIcon, Palette, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { api } from '../../../api/client'
import PageHeader from '../../../components/common/PageHeader'
import { Modal } from '../../../components/common/ui'
import { useConfirm } from '../../../components/common/ConfirmProvider'
import SiteRenderer, { mediaSrc } from '../SiteRenderer'
import { ImageField, StatusChip, publicUrl, uploadFiles, useWebsite } from './shared'
import { AiTemplateSuggest } from './ai'

const Loading = ({ err }) => err ? <div className="panel"><p className="form-error">{err}</p></div> : <p className="muted-line">Loading…</p>
const fmt = d => d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—'

// ---------------------------------------------------------------- dashboard
export function WebsiteHome() {
  const { data, err, reload } = useWebsite()
  const confirm = useConfirm()
  const [msg, setMsg] = useState(''), [e2, setE2] = useState(''), [busy, setBusy] = useState(false)
  if (!data) return <Loading err={err} />
  const url = publicUrl(data.publicPath), live = data.site.status === 'LIVE'
  const changes = data.pages.filter(p => p.hasChanges && p.status !== 'UNPUBLISHED').length
  const act = async (path, q) => { if (q && !(await confirm(q, { title: 'Please confirm', confirmLabel: 'Yes' }))) return; setBusy(true); setMsg(''); setE2(''); try { const r = await api(path, { method: 'POST' }); setMsg(r.message); reload() } catch (x) { setE2(x.message) } finally { setBusy(false) } }
  const tpl = data.catalog.templates.find(t => t.code === data.site.templateCode)
  return <>
    <PageHeader title="Website" description="Your school's public website – edit pages, design and menus, then publish." />
    {e2 && <div className="form-error" style={{ marginBottom: 12 }}>{e2}</div>}{msg && <div className="inline-success">{msg}</div>}
    <div className="wsa-hero panel" data-testid="ws-home">
      <div><div className="wsa-hero-status"><StatusChip s={data.site.status} /> {data.access.type === 'DYNAMIC' ? 'Dynamic website' : 'Static website'} · template <b>{tpl?.name}</b></div>
        <h2>{data.schoolName}</h2>
        <div className="fs-link"><input className="plain-input" readOnly value={url} onFocus={e => e.target.select()} /><button className="secondary-button" onClick={() => navigator.clipboard?.writeText(url)}><Copy size={14} /> Copy</button><a className="secondary-button" href={data.publicPath} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Open</a></div>
        <p className="muted-line">{live ? `Live since ${fmt(data.site.publishedAt)}.` : data.site.status === 'OFFLINE' ? 'Offline – visitors see a "coming soon" page.' : 'Not published yet – visitors see a "coming soon" page.'}{changes ? ` ${changes} page(s) have unpublished changes.` : ''}</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="primary-button" disabled={busy} data-testid="ws-publish-all" onClick={() => act('/school/website/publish', live ? null : 'Publish the website now? It will be visible to everyone with the link.')}><Globe size={15} /> {live ? 'Publish all changes' : 'Publish website'}</button>
          {live && <button className="secondary-button" disabled={busy} onClick={() => act('/school/website/offline', 'Take the website offline? Visitors will see a "coming soon" page.')}>Take offline</button>}
        </div>
      </div>
      <div className="wsa-hero-thumb"><TemplateThumb t={tpl} /></div>
    </div>
    <div className="wsa-stats">
      <Link to="/school/website/pages" className="panel"><FileText size={20} /><b>{data.access.used} / {data.access.type === 'DYNAMIC' ? data.access.maxPages : data.access.used}</b><span>pages</span></Link>
      <Link to="/school/website/enquiries" className="panel"><Inbox size={20} /><b>{data.newEnquiries}</b><span>new enquiries</span></Link>
      <Link to="/school/website/media" className="panel"><Upload size={20} /><b>{data.access.mediaUsedMb} MB</b><span>of {data.access.mediaLimitMb} MB media</span></Link>
      <Link to="/school/website/templates" className="panel"><LayoutTemplate size={20} /><b>{data.catalog.templates.filter(t => !t.locked).length}</b><span>templates available</span></Link>
    </div>
    <div className="wsa-steps panel"><h3>Get your website ready</h3><ol>
      <li><Link to="/school/website/templates">Choose a template</Link> that suits your school.</li>
      <li><Link to="/school/website/design">Add your logo, colours, contact details and social links.</Link></li>
      <li><Link to="/school/website/pages">Edit each page</Link> – replace sample text and photos with your own.</li>
      <li><Link to="/school/website/menus">Check the menu</Link>, then press <b>Publish website</b>.</li>
      <li>Share the link on WhatsApp, Google and your notice board. Enquiries arrive in <Link to="/school/website/enquiries">Enquiries</Link>.</li>
    </ol></div>
  </>
}

// ---------------------------------------------------------------- templates
export function TemplateThumb({ t, small }) {
  if (!t) return null
  const th = t.theme || {}
  return <svg viewBox="0 0 160 100" className={`wsa-tthumb ${small ? 'small' : ''}`} aria-hidden="true" style={{ fontFamily: th.headingFont }}>
    <rect width="160" height="100" fill={th.bg || '#fff'} />
    {t.header === 'topbar' && <rect width="160" height="5" fill={th.secondary} />}
    <rect y={t.header === 'topbar' ? 5 : 0} width="160" height="13" fill={t.header === 'transparent' ? 'transparent' : th.bg} />
    <circle cx={t.header === 'centered' || t.header === 'split' ? 80 : 10} cy={t.header === 'topbar' ? 11.5 : 6.5} r="4" fill={th.primary} />
    {[0, 1, 2, 3].map(i => <rect key={i} x={t.header === 'centered' ? 50 + i * 16 : 96 + i * 14} y={t.header === 'centered' ? 13 : t.header === 'topbar' ? 10 : 5} width="10" height="2.5" rx="1" fill={t.header === 'transparent' ? '#fff' : th.text} opacity=".6" />)}
    {t.recipe === 'playful' || t.recipe === 'modern' ? <><rect x="8" y="24" width="70" height="8" rx="2" fill={th.primary} /><rect x="8" y="36" width="50" height="4" rx="2" fill={th.text} opacity=".4" /><rect x="8" y="46" width="26" height="8" rx={th.radius / 3} fill={th.accent} /><rect x="86" y="22" width="66" height="42" rx={th.radius / 2} fill={th.primary} opacity=".35" /></>
      : t.recipe === 'minimal' ? <><rect x="20" y="24" width="120" height="40" fill="#cbd5e1" /><rect x="44" y="36" width="72" height="16" fill="#fff" /></>
        : <><rect y="18" width="160" height="46" fill={th.primary} /><rect x="30" y="30" width="100" height="7" rx="2" fill="#fff" /><rect x="50" y="41" width="60" height="3.5" rx="1.5" fill="#fff" opacity=".7" /><rect x="66" y="49" width="28" height="7" rx={th.radius / 3} fill={th.accent} /></>}
    {[0, 1, 2].map(i => <rect key={i} x={8 + i * 50} y="70" width="44" height="22" rx={th.radius / 3} fill={i === 1 ? th.accent : th.primary} opacity={i === 1 ? .55 : .18} />)}
  </svg>
}
export function TemplatesPage() {
  const { data, err, reload } = useWebsite()
  const confirm = useConfirm()
  const [view, setView] = useState(null), [msg, setMsg] = useState(''), [e2, setE2] = useState('')
  if (!data) return <Loading err={err} />
  const apply = async (t, mode) => {
    if (mode === 'fresh' && !(await confirm(`Start fresh with ${t.name}? All your pages are replaced with the template's starter pages. Media files are kept.`, { title: 'Replace pages?', confirmLabel: 'Replace pages', destructive: true }))) return
    setMsg(''); setE2('')
    try {
      const r = await api('/school/website/template', { method: 'POST', body: { code: t.code, mode } })
      if (t.primary || t.accent) await api('/school/website/settings', { method: 'PUT', body: { theme: { ...(t.primary ? { primary: t.primary } : {}), ...(t.accent ? { accent: t.accent } : {}) } } })
      setMsg(r.message + (t.primary || t.accent ? ' AI colours applied.' : '')); setView(null); reload()
    } catch (x) { setE2(x.message) }
  }
  return <>
    <PageHeader title="Templates" description="Pick a professional design. Changing the look keeps your content; starting fresh replaces your pages." />
    {e2 && <div className="form-error" style={{ marginBottom: 12 }}>{e2}</div>}{msg && <div className="inline-success">{msg}</div>}
    <AiTemplateSuggest about0={data.site.aiProfile?.about} Thumb={TemplateThumb} onPreview={t => setView({ ...data.catalog.templates.find(x => x.code === t.code), theme: t.theme, primary: t.primary, accent: t.accent })} onUse={t => apply(t, 'theme')} />
    <div className="wsa-tgrid" data-testid="ws-templates">{data.catalog.templates.map(t => <div key={t.code} className={`wsa-tcard ${data.site.templateCode === t.code ? 'current' : ''}`}>
      <button type="button" className="wsa-tprev" onClick={() => setView(t)}><TemplateThumb t={t} /></button>
      <div className="wsa-tinfo"><b>{t.name}</b>{t.tier === 'PREMIUM' && <span className="wsa-chip PREMIUM">Premium</span>}{data.site.templateCode === t.code && <span className="wsa-chip LIVE">In use</span>}<p>{t.about}</p>
        <div className="wsa-swatches">{['primary', 'secondary', 'accent'].map(k => <i key={k} style={{ background: t.theme[k] }} />)}<small>{t.theme.headingFont} / {t.theme.font}</small></div>
        {t.locked ? <p className="wsa-locked"><Lock size={12} /> {t.locked}</p> : <div className="wsa-tbtns"><button className="secondary-button" onClick={() => setView(t)}>Preview</button>{data.site.templateCode !== t.code && <button className="primary-button" onClick={() => apply(t, 'theme')}>Use this look</button>}</div>}
      </div></div>)}</div>
    {view && <TemplatePreview t={view} data={data} onClose={() => setView(null)} onApply={apply} />}
  </>
}
function TemplatePreview({ t, data, onClose, onApply }) {
  const [device, setDevice] = useState('desktop'), [page, setPage] = useState(null)
  useEffect(() => { api(`/school/website/pages/${data.pages.find(p => p.isHome)?._id}`).then(r => setPage(r.data.page)).catch(() => {}) }, [data])
  const site = { ...data.site, theme: { ...t.theme, logoUrl: data.site.theme?.logoUrl }, header: { ...data.site.header, style: t.header, menuStyle: t.menu }, footer: { ...data.site.footer, style: t.footer }, schoolName: data.schoolName, menus: { header: (data.site.menus?.header || []).map(m => ({ label: m.label, href: m.slug === 'home' ? '' : m.slug })), footer: [] } }
  return <Modal title={`${t.name} – preview`} subtitle="Your home page shown in this template's colours, fonts, header and footer" onClose={onClose} wide>
    <div className="wsa-devices" style={{ marginBottom: 10 }}>{[['desktop', '100%'], ['tablet', '820px'], ['mobile', '390px']].map(([k]) => <button key={k} className={device === k ? 'on' : ''} onClick={() => setDevice(k)}>{k}</button>)}</div>
    <div className="wsa-tpl-preview"><div style={{ width: device === 'desktop' ? '100%' : device === 'tablet' ? 820 : 390, margin: '0 auto' }}>{page ? <SiteRenderer site={site} page={{ ...page, sections: page.draft.sections, sidebar: page.draft.sidebar }} code={String(data.code).toLowerCase()} editor device={device} /> : <p className="muted-line">Loading…</p>}</div></div>
    {!t.locked && <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}><button className="primary-button" onClick={() => onApply(t, 'theme')}>Use this look (keep my content)</button><button className="secondary-button" onClick={() => onApply(t, 'fresh')}>Start fresh with its starter pages</button></div>}
  </Modal>
}

// ---------------------------------------------------------------- design
export function DesignPage() {
  const { data, err, reload } = useWebsite()
  const [v, setV] = useState(null), [msg, setMsg] = useState(''), [e2, setE2] = useState(''), [tab, setTab] = useState('brand')
  useEffect(() => { if (data && !v) { const s = data.site; setV({ theme: { ...s.theme }, header: { ...s.header }, footer: { ...s.footer }, seo: { ...s.seo }, social: { ...s.social }, contact: { ...s.contact } }) } }, [data, v])
  if (!data || !v) return <Loading err={err} />
  const set = (g, k, x) => setV(o => ({ ...o, [g]: { ...o[g], [k]: x } }))
  const save = async () => { setMsg(''); setE2(''); try { const r = await api('/school/website/settings', { method: 'PUT', body: v }); setMsg(r.message); reload() } catch (x) { setE2(x.message) } }
  const C = data.catalog
  const inp = (g, k, label, ph, type = 'text') => <label className="wsa-field"><span className="wsa-flabel">{label}</span><input className="plain-input" type={type} placeholder={ph} value={v[g][k] || ''} onChange={e => set(g, k, e.target.value)} /></label>
  return <>
    <PageHeader title="Design & settings" description="Logo, colours, fonts, header, footer, contact details, social links and Google settings." />
    {e2 && <div className="form-error" style={{ marginBottom: 12 }}>{e2}</div>}{msg && <div className="inline-success">{msg}</div>}
    <div className="fs-tabs">{[['brand', 'Logo & colours'], ['header', 'Header & footer'], ['contact', 'Contact & social'], ['seo', 'Google & SEO']].map(([k, l]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
    <div className="fs-grid">
      <section className="panel wsa-fields" data-testid="ws-design">
        {tab === 'brand' && <>
          <label className="wsa-field"><span className="wsa-flabel">Logo</span><ImageField value={v.theme.logoUrl} onChange={x => set('theme', 'logoUrl', x)} /></label>
          <label className="wsa-field"><span className="wsa-flabel">Browser tab icon (favicon)</span><ImageField value={v.theme.faviconUrl} onChange={x => set('theme', 'faviconUrl', x)} /></label>
          <div className="wsa-colors">{[['primary', 'Main colour'], ['secondary', 'Dark colour'], ['accent', 'Accent / buttons'], ['bg', 'Page background'], ['text', 'Text']].map(([k, l]) => <label key={k}><input type="color" value={v.theme[k] || '#000000'} onChange={e => set('theme', k, e.target.value)} /><span>{l}</span></label>)}</div>
          <div className="wsa-row2"><label className="wsa-field"><span className="wsa-flabel">Heading font</span><select className="plain-input" value={v.theme.headingFont} onChange={e => set('theme', 'headingFont', e.target.value)}>{C.fonts.map(f => <option key={f}>{f}</option>)}</select></label>
            <label className="wsa-field"><span className="wsa-flabel">Text font</span><select className="plain-input" value={v.theme.font} onChange={e => set('theme', 'font', e.target.value)}>{C.fonts.map(f => <option key={f}>{f}</option>)}</select></label></div>
          <label className="wsa-field"><span className="wsa-flabel">Corner roundness: {v.theme.radius ?? 12}px</span><input type="range" min="0" max="28" value={v.theme.radius ?? 12} onChange={e => set('theme', 'radius', Number(e.target.value))} /></label>
        </>}
        {tab === 'header' && <>
          <label className="wsa-field"><span className="wsa-flabel">Header style</span><select className="plain-input" value={v.header.style} onChange={e => set('header', 'style', e.target.value)}>{C.headerStyles.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="wsa-field"><span className="wsa-flabel">Menu style</span><select className="plain-input" value={v.header.menuStyle} onChange={e => set('header', 'menuStyle', e.target.value)}>{C.menuStyles.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="wsa-check"><input type="checkbox" checked={v.header.sticky !== false} onChange={e => set('header', 'sticky', e.target.checked)} /> Keep the header at the top while scrolling</label>
          <div className="wsa-row2">{inp('header', 'buttonLabel', 'Header button text', 'Admissions')}{inp('header', 'buttonLink', 'Header button link', '/admissions')}</div>
          <label className="wsa-field"><span className="wsa-flabel">Footer style</span><select className="plain-input" value={v.footer.style} onChange={e => set('footer', 'style', e.target.value)}>{C.footerStyles.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          {inp('footer', 'text', 'Footer text', '© 2027 Your School')}
          <label className="wsa-check"><input type="checkbox" checked={v.footer.showMap !== false} onChange={e => set('footer', 'showMap', e.target.checked)} /> Show a small map in the dark footer</label>
        </>}
        {tab === 'contact' && <>
          {inp('contact', 'address', 'Address', 'Street, area, city, PIN')}{inp('contact', 'mapQuery', 'Map location (school name and city works well)', 'Green Valley School, Chennai')}
          <div className="wsa-row2">{inp('contact', 'phone', 'Phone', '044 2222 3333')}{inp('contact', 'email', 'E-mail', 'office@school.in')}</div>
          {inp('contact', 'hours', 'Office hours', 'Mon – Sat, 8:30 am – 4:00 pm')}
          <div className="wsa-row2">{inp('social', 'facebook', 'Facebook link', 'https://facebook.com/…')}{inp('social', 'instagram', 'Instagram link', 'https://instagram.com/…')}</div>
          <div className="wsa-row2">{inp('social', 'youtube', 'YouTube link', 'https://youtube.com/…')}{inp('social', 'linkedin', 'LinkedIn link', 'https://linkedin.com/…')}</div>
          <div className="wsa-row2">{inp('social', 'x', 'X (Twitter) link', 'https://x.com/…')}{inp('social', 'whatsapp', 'WhatsApp number', '9876543210')}</div>
        </>}
        {tab === 'seo' && <>
          <button type="button" className="wsa-ai-btn" onClick={async () => { const home = data.pages.find(p => p.isHome); if (!home) return; try { const r = await api('/school/website/ai/seo', { method: 'POST', body: { pageId: home._id } }); setV(o => ({ ...o, seo: { ...o.seo, title: r.data.title, description: r.data.description } })) } catch (x) { setE2(x.message) } }}>✨ Write Google title and description with AI</button>
          {inp('seo', 'title', 'Website title in Google (max 70)', data.schoolName)}
          <label className="wsa-field"><span className="wsa-flabel">Description in Google (max 170)</span><textarea className="plain-input" rows={3} maxLength={170} value={v.seo.description || ''} onChange={e => set('seo', 'description', e.target.value)} /></label>
          {inp('seo', 'keywords', 'Keywords', 'CBSE school Chennai, best school near me')}
          <label className="wsa-field"><span className="wsa-flabel">Image shown when the link is shared</span><ImageField value={v.seo.image} onChange={x => set('seo', 'image', x)} /></label>
          {inp('seo', 'gaId', 'Google Analytics ID (optional)', 'G-XXXXXXX')}
        </>}
        <button className="primary-button" onClick={save} style={{ marginTop: 8 }}>Save</button>
      </section>
      <section className="panel"><h3>How it looks</h3><div className="wsa-mini-preview"><SiteRenderer site={{ ...data.site, ...v, schoolName: data.schoolName, menus: { header: (data.site.menus?.header || []).slice(0, 5).map(m => ({ label: m.label, href: m.slug })), footer: (data.site.menus?.footer || []).map(m => ({ label: m.label, href: m.slug })) } }} page={{ layout: 'FULL', sections: [{ id: 'p1', component: 'BANNER', style: 'hero-center', content: { title: data.schoolName, subtitle: v.seo.description, buttonLabel: 'Apply now' }, settings: { height: 'md', overlay: 40 }, design: {} }, { id: 'p2', component: 'FEATURES', style: 'cards', content: { title: 'Why choose us', items: [{ icon: '📚', title: 'Academics' }, { icon: '⚽', title: 'Sports' }, { icon: '🎨', title: 'Arts' }] }, settings: { columns: '3' }, design: { paddingY: 'sm' } }] }} code={String(data.code).toLowerCase()} editor device="mobile" /></div></section>
    </div>
  </>
}

// ---------------------------------------------------------------- pages
export function PagesPage() {
  const { data, err, reload } = useWebsite()
  const confirm = useConfirm(), nav = useNavigate()
  const [msg, setMsg] = useState(''), [e2, setE2] = useState(''), [adding, setAdding] = useState(false)
  if (!data) return <Loading err={err} />
  const dyn = data.access.type === 'DYNAMIC', pages = data.pages
  const act = async (fn) => { setMsg(''); setE2(''); try { const r = await fn(); if (r?.message) setMsg(r.message); reload() } catch (x) { setE2(x.message) } }
  const move = (i, d) => { const ids = pages.map(p => p._id); const [x] = ids.splice(i, 1); ids.splice(i + d, 0, x); act(() => api('/school/website/pages-order', { method: 'PUT', body: { ids } })) }
  return <>
    <PageHeader title="Pages" description={dyn ? `Using ${pages.length} of ${data.access.maxPages} pages in your plan.` : 'Static website: the pages are fixed; edit their text and pictures.'} action={dyn ? <button className="primary-button" data-testid="ws-add-page" disabled={pages.length >= data.access.maxPages} onClick={() => setAdding(true)}><Plus size={15} /> Add page</button> : null} />
    {e2 && <div className="form-error" style={{ marginBottom: 12 }}>{e2}</div>}{msg && <div className="inline-success">{msg}</div>}
    {dyn && pages.length >= data.access.maxPages && <p className="wsa-locked"><Lock size={12} /> Page limit reached. Ask Techqivik for extra pages.</p>}
    <div className="panel"><table className="data-table" data-testid="ws-pages"><thead><tr><th>Page</th><th>Address</th><th>Status</th><th>Last change</th><th /></tr></thead><tbody>
      {pages.map((p, i) => <tr key={p._id}>
        <td><b>{p.title}</b>{p.isHome && <span className="wsa-chip LIVE" style={{ marginLeft: 6 }}><Home size={11} /> Home</span>}<div className="muted-line">{p.sections} sections · {p.layout === 'FULL' ? 'full width' : 'with sidebar'}</div></td>
        <td><a href={`${data.publicPath}${p.isHome ? '' : '/' + p.slug}`} target="_blank" rel="noreferrer">/{p.isHome ? '' : p.slug}</a></td>
        <td><StatusChip s={p.status} />{p.hasChanges && p.status === 'PUBLISHED' && <div className="muted-line">unpublished changes</div>}</td>
        <td>{fmt(p.updatedAt)}</td>
        <td><div className="wsa-rowbtns">
          <button className="primary-button sm" onClick={() => nav(`/school/website/pages/${p._id}`)}><Pencil size={13} /> Edit</button>
          <button className="secondary-button sm" onClick={() => act(() => api(`/school/website/pages/${p._id}/publish`, { method: 'POST' }))}>Publish</button>
          {!p.isHome && p.status !== 'UNPUBLISHED' && <button className="secondary-button sm" onClick={() => act(() => api(`/school/website/pages/${p._id}/unpublish`, { method: 'POST' }))}>Hide</button>}
          {!p.isHome && <button className="secondary-button sm" title="Make home page" onClick={() => act(() => api(`/school/website/pages/${p._id}/home`, { method: 'POST' }))}><Home size={13} /></button>}
          {dyn && <><button className="icon-button" disabled={!i} title="Move up" onClick={() => move(i, -1)}><ArrowUp size={14} /></button><button className="icon-button" disabled={i === pages.length - 1} title="Move down" onClick={() => move(i, 1)}><ArrowDown size={14} /></button></>}
          {dyn && !p.isHome && <button className="icon-button" title="Delete" onClick={async () => { if (await confirm(`Delete the page "${p.title}"? This cannot be undone.`, { title: 'Delete page', confirmLabel: 'Delete', destructive: true })) act(() => api(`/school/website/pages/${p._id}`, { method: 'DELETE' })) }}><Trash2 size={14} /></button>}
        </div></td></tr>)}
    </tbody></table></div>
    {adding && <AddPage pages={pages} layouts={data.catalog.layouts} onClose={() => setAdding(false)} onDone={p => { setAdding(false); nav(`/school/website/pages/${p._id}`) }} />}
  </>
}
function AddPage({ pages, layouts, onClose, onDone }) {
  const [v, setV] = useState({ title: '', slug: '', layout: 'FULL', copyFrom: '' }), [err, setErr] = useState('')
  const submit = async e => { e.preventDefault(); setErr(''); try { const r = await api('/school/website/pages', { method: 'POST', body: v }); onDone(r.data.page) } catch (x) { setErr(x.message) } }
  return <Modal title="Add page" onClose={onClose}><form onSubmit={submit} className="wsa-fields">
    <label className="wsa-field"><span className="wsa-flabel">Page title</span><input className="plain-input" required value={v.title} onChange={e => setV({ ...v, title: e.target.value })} placeholder="e.g. Hostel" autoFocus /></label>
    <label className="wsa-field"><span className="wsa-flabel">Address (optional)</span><input className="plain-input" value={v.slug} onChange={e => setV({ ...v, slug: e.target.value })} placeholder={v.title ? v.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'hostel'} /></label>
    <label className="wsa-field"><span className="wsa-flabel">Layout</span><select className="plain-input" value={v.layout} onChange={e => setV({ ...v, layout: e.target.value })}>{layouts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
    <label className="wsa-field"><span className="wsa-flabel">Start from</span><select className="plain-input" value={v.copyFrom} onChange={e => setV({ ...v, copyFrom: e.target.value })}><option value="">A simple blank page</option>{pages.map(p => <option key={p._id} value={p._id}>Copy of {p.title}</option>)}</select></label>
    {err && <p className="form-error">{err}</p>}<button className="primary-button">Create and edit</button>
  </form></Modal>
}

// ---------------------------------------------------------------- menus
export function MenusPage() {
  const { data, err, reload } = useWebsite()
  const [m, setM] = useState(null), [which, setWhich] = useState('header'), [msg, setMsg] = useState(''), [e2, setE2] = useState('')
  const drag = useRef(null)
  useEffect(() => { if (data && !m) setM({ header: data.site.menus?.header || [], footer: data.site.menus?.footer || [] }) }, [data, m])
  if (!data || !m) return <Loading err={err} />
  const items = m[which], setItems = x => setM({ ...m, [which]: x })
  const upd = (path, patch) => { const a = JSON.parse(JSON.stringify(items)); const [i, j] = path; if (j == null) a[i] = { ...a[i], ...patch }; else a[i].children[j] = { ...a[i].children[j], ...patch }; setItems(a) }
  const del = ([i, j]) => { const a = JSON.parse(JSON.stringify(items)); if (j == null) a.splice(i, 1); else a[i].children.splice(j, 1); setItems(a) }
  const mv = ([i, j], d) => { const a = JSON.parse(JSON.stringify(items)); const arr = j == null ? a : a[i].children, k = j == null ? i : j; if (k + d < 0 || k + d >= arr.length) return; const [x] = arr.splice(k, 1); arr.splice(k + d, 0, x); setItems(a) }
  const nest = (i) => { if (!i) return; const a = JSON.parse(JSON.stringify(items)); const [x] = a.splice(i, 1); a[i - 1].children = [...(a[i - 1].children || []), { ...x, children: [] }, ...(x.children || [])]; setItems(a) }
  const unnest = (i, j) => { const a = JSON.parse(JSON.stringify(items)); const [x] = a[i].children.splice(j, 1); a.splice(i + 1, 0, { ...x, children: [] }); setItems(a) }
  const onDrop = (to) => { const from = drag.current; drag.current = null; if (from == null || from === to) return; const a = [...items]; const [x] = a.splice(from, 1); a.splice(to, 0, x); setItems(a) }
  const save = async () => { setMsg(''); setE2(''); try { const r = await api('/school/website/menus', { method: 'PUT', body: m }); setMsg(r.message); reload() } catch (x) { setE2(x.message) } }
  const row = (it, path, top) => <div className={`wsa-menu-row ${top ? '' : 'child'}`} key={path.join('-')} draggable={top} onDragStart={() => { drag.current = path[0] }} onDragOver={e => e.preventDefault()} onDrop={() => top && onDrop(path[0])}>
    {top && <span className="wsa-grip">⋮⋮</span>}
    <input className="plain-input" value={it.label} onChange={e => upd(path, { label: e.target.value })} placeholder="Label" />
    <select className="plain-input" value={it.type === 'URL' ? '__url' : it.slug} onChange={e => e.target.value === '__url' ? upd(path, { type: 'URL', slug: '', url: it.url || 'https://' }) : upd(path, { type: 'PAGE', slug: e.target.value, url: '' })}>{data.pages.map(p => <option key={p.slug} value={p.slug}>{p.title}</option>)}<option value="__url">Web link…</option></select>
    {it.type === 'URL' && <input className="plain-input" value={it.url || ''} onChange={e => upd(path, { url: e.target.value })} placeholder="https://…" />}
    <span className="wsa-menu-tools"><button className="icon-button" title="Up" onClick={() => mv(path, -1)}><ArrowUp size={13} /></button><button className="icon-button" title="Down" onClick={() => mv(path, 1)}><ArrowDown size={13} /></button>
      {top ? <button className="icon-button" title="Put under the item above (dropdown)" disabled={!path[0]} onClick={() => nest(path[0])}>↳</button> : <button className="icon-button" title="Move out of dropdown" onClick={() => unnest(path[0], path[1])}>↰</button>}
      <button className="icon-button" title="Delete" onClick={() => del(path)}><Trash2 size={13} /></button></span>
  </div>
  return <>
    <PageHeader title="Menus" description="Drag to reorder. Use ↳ to put an item in a dropdown under the item above." />
    {e2 && <div className="form-error" style={{ marginBottom: 12 }}>{e2}</div>}{msg && <div className="inline-success">{msg}</div>}
    <div className="fs-tabs">{[['header', 'Top menu'], ['footer', 'Footer links']].map(([k, l]) => <button key={k} type="button" className={which === k ? 'on' : ''} onClick={() => setWhich(k)}>{l}</button>)}</div>
    <div className="panel" data-testid="ws-menus">{items.map((it, i) => <div key={i}>{row(it, [i], true)}{(it.children || []).map((c, j) => row(c, [i, j], false))}</div>)}
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}><button className="secondary-button" onClick={() => setItems([...items, { label: 'New item', type: 'PAGE', slug: data.pages[0]?.slug, children: [] }])}><Plus size={14} /> Add menu item</button><button className="primary-button" onClick={save}>Save menus</button></div>
    </div>
  </>
}

// ---------------------------------------------------------------- media
export function MediaPage() {
  const confirm = useConfirm()
  const [d, setD] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [q, setQ] = useState('')
  const load = () => api('/school/website/media').then(r => setD(r.data)).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])
  const up = async e => { const fs = [...(e.target.files || [])]; e.target.value = ''; if (!fs.length) return; setBusy(true); setErr(''); setMsg(''); try { const r = await uploadFiles(fs); setMsg(`${r.length} file(s) uploaded.`); load() } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  const items = (d?.items || []).filter(m => !q || `${m.name} ${m.alt} ${m.folder}`.toLowerCase().includes(q.toLowerCase()))
  return <>
    <PageHeader title="Media library" description={d ? `${d.usedMb} MB of ${d.limitMb} MB used. Photos are resized automatically before upload.` : 'Images and documents for your website.'} action={<label className="primary-button"><Upload size={15} /> {busy ? 'Uploading…' : 'Upload'}<input type="file" hidden multiple accept="image/*,application/pdf" onChange={up} disabled={busy} /></label>} />
    {err && <div className="form-error" style={{ marginBottom: 12 }}>{err}</div>}{msg && <div className="inline-success">{msg}</div>}
    <input className="plain-input" style={{ maxWidth: 320, marginBottom: 12 }} placeholder="Search files" value={q} onChange={e => setQ(e.target.value)} />
    {!d ? <p className="muted-line">Loading…</p> : !items.length ? <div className="panel muted-line">No files yet. Upload your school photos and documents.</div> :
      <div className="wsa-media-grid big" data-testid="ws-media">{items.map(m => <div key={m._id} className="wsa-media">
        {m.kind === 'IMAGE' ? <img src={mediaSrc(m.url)} alt={m.alt || m.name} loading="lazy" /> : <span className="wsa-doc">📄</span>}
        <small title={m.name}>{m.name}</small><small className="muted-line">{Math.round((m.bytes || 0) / 1024)} KB</small>
        <div className="wsa-media-tools"><input className="plain-input" placeholder="Alt text (for Google & screen readers)" defaultValue={m.alt || ''} onBlur={e => e.target.value !== (m.alt || '') && api(`/school/website/media/${m._id}`, { method: 'PUT', body: { alt: e.target.value } })} />
          <button className="icon-button" title="Copy link" onClick={() => navigator.clipboard?.writeText(mediaSrc(m.url))}><Copy size={13} /></button>
          <button className="icon-button" title="Delete" onClick={async () => { if (await confirm(`Delete ${m.name}? Pages that use it will show no picture there.`, { title: 'Delete file', confirmLabel: 'Delete', destructive: true })) { await api(`/school/website/media/${m._id}`, { method: 'DELETE' }); load() } }}><Trash2 size={13} /></button></div>
      </div>)}</div>}
  </>
}

// ---------------------------------------------------------------- enquiries
export function EnquiriesPage() {
  const [items, setItems] = useState(null), [status, setStatus] = useState(''), [err, setErr] = useState(''), [msg, setMsg] = useState('')
  const load = () => api(`/school/website/enquiries${status ? `?status=${status}` : ''}`).then(r => setItems(r.data.items)).catch(e => setErr(e.message))
  useEffect(() => { load() }, [status]) // eslint-disable-line
  const act = async (fn) => { setErr(''); setMsg(''); try { const r = await fn(); setMsg(r.message); load() } catch (x) { setErr(x.message) } }
  return <>
    <PageHeader title="Website enquiries" description="Messages and admission enquiries sent from your website." />
    {err && <div className="form-error" style={{ marginBottom: 12 }}>{err}</div>}{msg && <div className="inline-success">{msg}</div>}
    <div className="fs-tabs">{[['', 'All'], ['NEW', 'New'], ['CONTACTED', 'Contacted'], ['CLOSED', 'Closed']].map(([k, l]) => <button key={k} type="button" className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>{l}</button>)}</div>
    <div className="panel">{!items ? <p className="muted-line">Loading…</p> : !items.length ? <p className="muted-line">No enquiries yet.</p> :
      <table className="data-table" data-testid="ws-enquiries"><thead><tr><th>Received</th><th>From</th><th>Type</th><th>Message</th><th>Status</th><th /></tr></thead><tbody>
        {items.map(x => <tr key={x._id}><td>{fmt(x.createdAt)}</td><td><b>{x.name}</b><div><a href={`tel:${x.phone}`}>{x.phone}</a>{x.email && <> · <a href={`mailto:${x.email}`}>{x.email}</a></>}</div></td>
          <td>{x.type === 'ADMISSION' ? `Admission${x.className ? ` · ${x.className}` : ''}${x.childName ? ` · ${x.childName}` : ''}` : 'Message'}</td><td style={{ maxWidth: 320 }}>{x.message}</td>
          <td><select className="plain-input" value={x.status} onChange={e => act(() => api(`/school/website/enquiries/${x._id}`, { method: 'PUT', body: { status: e.target.value } }))}><option value="NEW">New</option><option value="CONTACTED">Contacted</option><option value="CLOSED">Closed</option></select></td>
          <td><div className="wsa-rowbtns"><a className="secondary-button sm" href={`https://wa.me/${String(x.phone).replace(/\D/g, '').replace(/^(\d{10})$/, '91$1')}`} target="_blank" rel="noreferrer">WhatsApp</a>{!x.admissionId ? <button className="primary-button sm" onClick={() => act(() => api(`/school/website/enquiries/${x._id}/convert`, { method: 'POST' }))}>Add to admissions</button> : <span className="muted-line">In admissions</span>}</div></td></tr>)}
      </tbody></table>}</div>
  </>
}
