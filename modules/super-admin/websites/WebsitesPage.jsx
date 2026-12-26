// Super Admin – School websites: who may use the builder (Static / Dynamic), page limits, premium access,
// templates and components available platform-wide, and website pricing.
import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, Settings2 } from 'lucide-react'
import { api } from '../../../api/client'
import PageHeader from '../../../components/common/PageHeader'
import { Modal, money } from '../../../components/common/ui'
import '../../website/admin/admin.css'

const STATUS = { DISABLED: ['Off', '#f1f5f9', '#475569'], NOT_STARTED: ['Enabled – not started', '#fef3c7', '#b45309'], DRAFT: ['Draft', '#e0e7ff', '#3730a3'], LIVE: ['Live', '#dcfce7', '#15803d'], OFFLINE: ['Offline', '#fee2e2', '#b91c1c'] }
const Chip = ({ s }) => { const [l, bg, c] = STATUS[s] || [s, '#eee', '#333']; return <span style={{ background: bg, color: c, borderRadius: 999, padding: '2px 9px', fontSize: 11.5, fontWeight: 700 }}>{l}</span> }

export default function WebsitesPage() {
  const [tab, setTab] = useState('schools')
  return <>
    <PageHeader title="School websites" description="Turn the website builder on for schools, choose Static or Dynamic, set page limits, premium access, templates, components and pricing." />
    <div className="fs-tabs">{[['schools', 'Schools'], ['catalog', 'Templates & components'], ['pricing', 'Pricing']].map(([k, l]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
    {tab === 'schools' ? <Schools /> : <Catalog tab={tab} />}
  </>
}

function Schools() {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [edit, setEdit] = useState(null), [msg, setMsg] = useState(''), [q, setQ] = useState(''), [f, setF] = useState('')
  const load = () => api('/admin/websites').then(r => setD(r.data)).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])
  const rows = useMemo(() => (d?.items || []).filter(x => (!q || `${x.name} ${x.code}`.toLowerCase().includes(q.toLowerCase())) && (!f || (f === 'ON' ? x.access.enabled : x.siteStatus === f))), [d, q, f])
  if (!d) return err ? <p className="form-error">{err}</p> : <p className="muted-line">Loading…</p>
  const on = d.items.filter(x => x.access.enabled), live = d.items.filter(x => x.siteStatus === 'LIVE')
  return <>
    {msg && <div className="inline-success">{msg}</div>}
    <div className="wsa-stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 12, margin: '0 0 14px' }}>
      <div className="panel"><b style={{ fontSize: 22 }}>{on.length}</b><div className="muted-line">schools with website</div></div>
      <div className="panel"><b style={{ fontSize: 22 }}>{live.length}</b><div className="muted-line">websites live</div></div>
      <div className="panel"><b style={{ fontSize: 22 }}>{on.filter(x => x.access.type === 'DYNAMIC').length} / {on.filter(x => x.access.type === 'STATIC').length}</b><div className="muted-line">dynamic / static</div></div>
      <div className="panel"><b style={{ fontSize: 22 }}>{money(on.reduce((t, x) => t + x.yearlyCharge, 0))}</b><div className="muted-line">website income per year (estimate)</div></div>
    </div>
    <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}><input className="plain-input" style={{ maxWidth: 280 }} placeholder="Search school" value={q} onChange={e => setQ(e.target.value)} />
      <select className="plain-input" style={{ maxWidth: 220 }} value={f} onChange={e => setF(e.target.value)}><option value="">All schools</option><option value="ON">Website enabled</option><option value="LIVE">Live</option><option value="DRAFT">Draft</option><option value="NOT_STARTED">Not started</option><option value="OFFLINE">Offline</option></select></div>
    <div className="panel"><div className="table-scroll"><table className="data-table" data-testid="sa-websites"><thead><tr><th>School</th><th>Website</th><th>Type</th><th>Pages</th><th>Template</th><th>Premium</th><th>Enquiries</th><th>Yearly</th><th /></tr></thead><tbody>
      {rows.map(x => <tr key={x.schoolId}><td><b>{x.name}</b><div className="muted-line">{x.code}{x.access.customDomain ? ` · ${x.access.customDomain}` : ''}</div></td>
        <td><Chip s={x.siteStatus} />{x.publishedAt && <div className="muted-line">published {new Date(x.publishedAt).toLocaleDateString('en-IN')}</div>}</td>
        <td>{x.access.enabled ? (x.access.type === 'DYNAMIC' ? 'Dynamic' : 'Static') : '—'}</td>
        <td>{x.access.enabled ? `${x.publishedPages}/${x.pages} published · limit ${x.access.type === 'DYNAMIC' ? x.access.maxPages + x.access.extraPages : '—'}` : '—'}</td>
        <td>{d.templates.find(t => t.code === x.template)?.name || '—'}</td>
        <td>{[x.access.premiumTemplates && 'Templates', x.access.premiumComponents && 'Components'].filter(Boolean).join(', ') || '—'}</td>
        <td>{x.enquiries || 0}</td><td>{x.access.enabled ? money(x.yearlyCharge) : '—'}</td>
        <td><div style={{ display: 'flex', gap: 4 }}>{x.siteStatus === 'LIVE' && <a className="icon-button" href={x.publicPath} target="_blank" rel="noreferrer" title="Open website"><ExternalLink size={15} /></a>}<button className="secondary-button sm" data-testid={`sa-web-${x.code}`} onClick={() => setEdit(x)}><Settings2 size={14} /> Configure</button></div></td></tr>)}
    </tbody></table></div></div>
    {edit && <AccessModal row={edit} templates={d.templates} pricing={d.pricing} onClose={() => setEdit(null)} onSaved={m => { setMsg(m); setEdit(null); load() }} />}
  </>
}

function AccessModal({ row, templates, pricing, onClose, onSaved }) {
  const a = row.access
  const [v, setV] = useState({ enabled: a.enabled, type: a.type, maxPages: a.maxPages, extraPages: a.extraPages, premiumTemplates: a.premiumTemplates, premiumComponents: a.premiumComponents, allowedTemplates: a.allowedTemplates || [], mediaLimitMb: a.mediaLimitMb, customDomain: a.customDomain || '', priceNote: a.priceNote || '' }), [err, setErr] = useState('')
  const set = (k, x) => setV(o => ({ ...o, [k]: x }))
  const est = !v.enabled ? 0 : v.type === 'STATIC' ? pricing.staticYearly : pricing.dynamicYearly + Math.ceil((Number(v.extraPages) || 0) / Math.max(1, pricing.extraPagePack)) * pricing.extraPagePackPrice + (v.premiumTemplates ? pricing.premiumTemplate : 0) + (v.premiumComponents ? pricing.premiumComponents : 0)
  const save = async () => { setErr(''); try { const r = await api(`/admin/websites/${row.schoolId}`, { method: 'PUT', body: v }); onSaved(r.message) } catch (x) { setErr(x.message) } }
  const toggleT = c => set('allowedTemplates', v.allowedTemplates.includes(c) ? v.allowedTemplates.filter(x => x !== c) : [...v.allowedTemplates, c])
  return <Modal title={`Website – ${row.name}`} subtitle="What this school can use in the website builder" onClose={onClose} wide>
    <div className="wsa-fields" data-testid="sa-web-modal">
      <label className="wsa-check" style={{ fontSize: 14, fontWeight: 700 }}><input type="checkbox" checked={v.enabled} onChange={e => set('enabled', e.target.checked)} /> Website builder enabled for this school</label>
      {v.enabled && <>
        <div className="wsa-row2">
          <label className={`wsa-typecard ${v.type === 'STATIC' ? 'on' : ''}`}><input type="radio" name="wt" checked={v.type === 'STATIC'} onChange={() => set('type', 'STATIC')} /><b>Static website</b><small>Template pages with fixed layout. School edits text, pictures and menu names. {money(pricing.staticYearly)} / year.</small></label>
          <label className={`wsa-typecard ${v.type === 'DYNAMIC' ? 'on' : ''}`}><input type="radio" name="wt" checked={v.type === 'DYNAMIC'} onChange={() => set('type', 'DYNAMIC')} /><b>Dynamic website</b><small>Full builder: add pages, sections, layouts and styles. Setup {money(pricing.dynamicSetup)} + {money(pricing.dynamicYearly)} / year.</small></label>
        </div>
        {v.type === 'DYNAMIC' && <div className="wsa-row2"><label className="wsa-field"><span className="wsa-flabel">Pages in package</span><input className="plain-input" type="number" min="1" value={v.maxPages} onChange={e => set('maxPages', e.target.value)} /></label>
          <label className="wsa-field"><span className="wsa-flabel">Extra pages bought ({money(pricing.extraPagePackPrice)} per {pricing.extraPagePack})</span><input className="plain-input" type="number" min="0" value={v.extraPages} onChange={e => set('extraPages', e.target.value)} /></label></div>}
        <label className="wsa-check"><input type="checkbox" checked={v.premiumTemplates} onChange={e => set('premiumTemplates', e.target.checked)} /> Premium templates unlocked ({money(pricing.premiumTemplate)})</label>
        <label className="wsa-check"><input type="checkbox" checked={v.premiumComponents} onChange={e => set('premiumComponents', e.target.checked)} /> Premium component styles and animations unlocked ({money(pricing.premiumComponents)})</label>
        <div className="wsa-field"><span className="wsa-flabel">Templates this school may use (none ticked = all active templates)</span><div className="fs-checks">{templates.filter(t => t.active).map(t => <label key={t.code}><input type="checkbox" checked={v.allowedTemplates.includes(t.code)} onChange={() => toggleT(t.code)} /> {t.name}{t.tier === 'PREMIUM' ? ' ★' : ''}</label>)}</div></div>
        <div className="wsa-row2"><label className="wsa-field"><span className="wsa-flabel">Media storage (MB)</span><input className="plain-input" type="number" min="10" value={v.mediaLimitMb} onChange={e => set('mediaLimitMb', e.target.value)} /></label>
          <label className="wsa-field"><span className="wsa-flabel">Custom domain (for your records / DNS setup)</span><input className="plain-input" placeholder="www.school.in" value={v.customDomain} onChange={e => set('customDomain', e.target.value)} /></label></div>
        <label className="wsa-field"><span className="wsa-flabel">Price note (offer, discount…)</span><input className="plain-input" value={v.priceNote} onChange={e => set('priceNote', e.target.value)} /></label>
        <p className="muted-line">Estimated yearly charge: <b>{money(est)}</b>{v.type === 'DYNAMIC' ? ` (+ one-time setup ${money(pricing.dynamicSetup)})` : ''}</p>
      </>}
      {!v.enabled && a.enabled && <p className="form-error">Turning off takes the school's website offline. Pages are kept.</p>}
      {err && <p className="form-error">{err}</p>}
      <button className="primary-button" onClick={save}>Save</button>
    </div>
  </Modal>
}

function Catalog({ tab }) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [tpl, setTpl] = useState({}), [dc, setDc] = useState([]), [ds, setDs] = useState([]), [pr, setPr] = useState({})
  const load = () => api('/admin/website-catalog').then(r => { const x = r.data; setD(x); setTpl(Object.fromEntries(x.templates.map(t => [t.code, { active: t.active, tier: t.tier, price: t.price, name: t.name }]))); setDc(Object.entries(x.components).filter(([, c]) => c.disabled).map(([k]) => k)); setDs(Object.entries(x.components).flatMap(([k, c]) => c.styles.filter(s => s.disabled).map(s => `${k}:${s.code}`))); setPr(x.pricing) }).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])
  if (!d) return err ? <p className="form-error">{err}</p> : <p className="muted-line">Loading…</p>
  const save = async () => { setErr(''); setMsg(''); try { const r = await api('/admin/website-catalog', { method: 'PUT', body: { templates: tpl, disabledComponents: dc, disabledStyles: ds, pricing: pr } }); setMsg(r.message); load() } catch (x) { setErr(x.message) } }
  const setT = (c, k, x) => setTpl(o => ({ ...o, [c]: { ...o[c], [k]: x } }))
  const PR = [['staticYearly', 'Static website – per year'], ['dynamicSetup', 'Dynamic website – one-time setup'], ['dynamicYearly', 'Dynamic website – per year'], ['includedPages', 'Pages included in Dynamic (default)'], ['extraPagePack', 'Extra pages per pack'], ['extraPagePackPrice', 'Price per extra page pack – per year'], ['premiumTemplate', 'Premium templates unlock'], ['premiumComponents', 'Premium components unlock'], ['staticPages', 'Pages in a Static website']]
  return <>
    {err && <div className="form-error" style={{ marginBottom: 12 }}>{err}</div>}{msg && <div className="inline-success">{msg}</div>}
    {tab === 'catalog' ? <div className="fs-grid">
      <section className="panel" data-testid="sa-templates"><h3>Templates ({d.templates.length})</h3><table className="data-table"><thead><tr><th>Template</th><th>Active</th><th>Tier</th><th>Price ₹</th></tr></thead><tbody>
        {d.templates.map(t => <tr key={t.code}><td><input className="plain-input" value={tpl[t.code]?.name || ''} onChange={e => setT(t.code, 'name', e.target.value)} /><div className="muted-line">{t.about}</div></td>
          <td><input type="checkbox" checked={tpl[t.code]?.active !== false} onChange={e => setT(t.code, 'active', e.target.checked)} /></td>
          <td><select className="plain-input" value={tpl[t.code]?.tier} onChange={e => setT(t.code, 'tier', e.target.value)}><option value="FREE">Free</option><option value="PREMIUM">Premium</option></select></td>
          <td><input className="plain-input" type="number" style={{ width: 100 }} value={tpl[t.code]?.price ?? 0} onChange={e => setT(t.code, 'price', e.target.value)} /></td></tr>)}
      </tbody></table></section>
      <section className="panel" data-testid="sa-components"><h3>Components and styles</h3><p className="muted-line">Untick to hide a component or style from every school. ★ = premium style.</p>
        {Object.entries(d.components).map(([k, c]) => <div key={k} className="wsa-comp-row"><label className="wsa-check" style={{ fontWeight: 700 }}><input type="checkbox" checked={!dc.includes(k)} onChange={e => setDc(e.target.checked ? dc.filter(x => x !== k) : [...dc, k])} /> {c.name}</label>
          <div className="fs-checks" style={{ margin: '4px 0 10px 22px' }}>{c.styles.map(s => { const key = `${k}:${s.code}`; return <label key={key}><input type="checkbox" disabled={dc.includes(k)} checked={!ds.includes(key)} onChange={e => setDs(e.target.checked ? ds.filter(x => x !== key) : [...ds, key])} /> {s.name}{s.premium ? ' ★' : ''}</label> })}</div></div>)}
      </section></div>
      : <section className="panel" style={{ maxWidth: 640 }} data-testid="sa-pricing"><h3>Website pricing</h3><div className="wsa-fields">{PR.map(([k, l]) => <label key={k} className="wsa-field"><span className="wsa-flabel">{l}</span><input className="plain-input" type="number" min="0" value={pr[k] ?? ''} onChange={e => setPr({ ...pr, [k]: e.target.value })} /></label>)}</div>
        <p className="muted-line">Schools see locked items with this price. Unlock them for a school in Schools → Configure after payment.</p></section>}
    <button className="primary-button" style={{ marginTop: 12 }} onClick={save}>Save</button>
  </>
}
