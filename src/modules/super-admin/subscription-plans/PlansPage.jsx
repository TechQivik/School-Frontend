import { useEffect, useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { humanize } from '../../../components/common/ui'
import PageHeader from '../../../components/common/PageHeader'
import { api } from '../../../api/client'
import { ALL_MODULES } from '../module-management/modules'
const blank = { name: '', code: '', price: 0, billingCycle: 'YEARLY', maxStudents: 500, maxBranches: 1, modules: [] }
export default function PlansPage() {
  const [plans, setPlans] = useState([]), [show, setShow] = useState(false), [f, setF] = useState(blank), [editId, setEditId] = useState(null), [err, setErr] = useState(''), [apply, setApply] = useState(true), [note, setNote] = useState('')
  const load = () => api('/plans').then(r => setPlans(r.data.items)).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])
  const open = p => { setNote(''); setApply(true); setEditId(p?._id || null); setF(p ? { ...p } : blank); setShow(true) }
  const toggleActive = async p => { try { await api(`/plans/${p._id}`, { method: 'PATCH', body: { isActive: !p.isActive } }); load() } catch (x) { setErr(x.message) } }
  const remove = async p => { if (!confirm(`Delete plan ${p.name}?`)) return; try { await api(`/plans/${p._id}`, { method: 'DELETE' }); load() } catch (x) { setErr(x.message) } }
  const allSelected = ALL_MODULES.every(m => f.modules.includes(m))
  const selectAll = () => setF({ ...f, modules: allSelected ? [] : [...ALL_MODULES] })
  const toggle = m => setF({ ...f, modules: f.modules.includes(m) ? f.modules.filter(x => x !== m) : [...f.modules, m] })
  const save = async e => { e.preventDefault(); setErr('')
    try { const { _id, createdAt, updatedAt, __v, code, ...rest } = f
      if (editId) { const r = await api(`/plans/${editId}`, { method: 'PATCH', body: { ...rest, applyToSchools: apply } }); setNote(r.message || 'Plan updated.') } else await api('/plans', { method: 'POST', body: f })
      setShow(false); load() } catch (x) { setErr(x.message) } }
  return <>{note && <div className="inline-success" style={{ marginBottom: 12 }}>{note}</div>}<PageHeader title="Subscription plans" description="Pick exactly which modules each plan unlocks. This is enforced on the server." action={<button className="primary-button" onClick={() => open()}><Plus size={17} /> Create plan</button>} />
    {err && <div className="form-error">{err}</div>}
    <div className="plans-grid">{plans.map(p => <section className="panel pricing-card" key={p._id}><div className="pricing-top"><span className="plan-tag">{p.name}{!p.isActive && ' · inactive'}</span><span className="plan-school-count">{p.maxBranches} branch(es) · {p.maxStudents} students</span></div>
      <h2>₹{p.price}<small> / {p.billingCycle.toLowerCase()}</small></h2><div className="pricing-divider" /><strong className="feature-title">{p.modules.length} modules</strong>
      <ul>{p.modules.slice(0, 8).map(m => <li key={m}><Check size={15} />{humanize(m)}</li>)}{p.modules.length > 8 && <li>+{p.modules.length - 8} more</li>}</ul><div style={{ display: 'flex', gap: 8 }}><button className="secondary-button full-button" onClick={() => open(p)}>Edit</button><button className="secondary-button full-button" onClick={() => toggleActive(p)}>{p.isActive ? 'Deactivate' : 'Activate'}</button><button className="secondary-button full-button" style={{ color: '#c53030', borderColor: '#f3c4c4' }} onClick={() => remove(p)}>Delete</button></div></section>)}</div>
    {show && <div className="modal-backdrop" onClick={() => setShow(false)}><div className="modal-card" style={{ maxHeight: '92vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}><div className="modal-heading"><h2>{editId ? 'Edit' : 'Create'} plan</h2><button className="icon-button" onClick={() => setShow(false)}><X size={19} /></button></div>
      <form onSubmit={save}>
        <label className="field-label">Name<input className="plain-input" required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
        {!editId && <label className="field-label">Code<input className="plain-input" required value={f.code} onChange={e => setF({ ...f, code: e.target.value })} /></label>}
        <label className="field-label">Price (₹)<input className="plain-input" type="number" min="0" value={f.price} onChange={e => setF({ ...f, price: +e.target.value })} /></label>
        <label className="field-label">Billing<select className="plain-input" value={f.billingCycle} onChange={e => setF({ ...f, billingCycle: e.target.value })}><option>YEARLY</option><option>MONTHLY</option></select></label>
        <label className="field-label">Max students<input className="plain-input" type="number" value={f.maxStudents} onChange={e => setF({ ...f, maxStudents: +e.target.value })} /></label>
        <label className="field-label">Max branches<input className="plain-input" type="number" min="1" value={f.maxBranches} onChange={e => setF({ ...f, maxBranches: +e.target.value })} /></label>
        <div className="field-label"><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span>Modules ({f.modules.length} of {ALL_MODULES.length} selected)</span><label style={{ fontSize: 12, fontWeight: 700, color: '#6b61d7', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}><input type="checkbox" checked={allSelected} onChange={selectAll} /> Select all</label></div><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>{ALL_MODULES.map(m => <label key={m} style={{ fontSize: 13 }}><input type="checkbox" checked={f.modules.includes(m)} onChange={() => toggle(m)} /> {humanize(m)}</label>)}</div></div>
        {err && <div className="form-error" style={{ marginTop: 0 }}>{err}</div>}
        {editId && <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13, margin: '14px 0 4px', lineHeight: 1.5 }}><input type="checkbox" style={{ width: 18, height: 18, marginTop: 2 }} checked={apply} onChange={e => setApply(e.target.checked)} /><span><strong>Also apply to the {f.schoolCount || 0} school(s) already on this plan</strong><br /><span style={{ color: '#64748b' }}>Their menus and User roles follow these modules and limits. This replaces any per-school “Module access” changes. Untick to affect only new subscriptions.</span></span></label>}
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShow(false)}>Cancel</button><button className="primary-button">Save plan</button></div></form></div></div>}</>
}
