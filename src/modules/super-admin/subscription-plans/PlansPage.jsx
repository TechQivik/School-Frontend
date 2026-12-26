import { useEffect, useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { humanize } from '../../../components/common/ui'
import PageHeader from '../../../components/common/PageHeader'
import { api } from '../../../api/client'
import { useConfirm } from '../../../components/common/ConfirmProvider'

const blank = { name: '', code: '', price: 0, billingCycle: 'YEARLY', maxStudents: 500, maxBranches: 1, modules: [] }

export default function PlansPage() {
  const confirm = useConfirm()
  const [plans, setPlans] = useState([])
  const [modules, setModules] = useState([])
  const [show, setShow] = useState(false)
  const [form, setForm] = useState(blank)
  const [editId, setEditId] = useState(null)
  const [err, setErr] = useState('')
  const [apply, setApply] = useState(true)
  const [note, setNote] = useState('')

  const load = async () => {
    try {
      const [planResponse, moduleResponse] = await Promise.all([api('/plans'), api('/modules')])
      setPlans(planResponse.data.items)
      setModules(moduleResponse.data.items.filter(m => m.key !== 'MULTI_BRANCH'))   // Branches module is hidden for now (sheet 24 Dec #49)
    } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [])

  const open = plan => {
    setNote('')
    setErr('')
    setApply(true)
    setEditId(plan?._id || null)
    setForm(plan ? { ...plan, modules: plan.modules || [] } : { ...blank })
    setShow(true)
  }
  const toggleActive = async plan => {
    try { await api(`/plans/${plan._id}`, { method: 'PATCH', body: { isActive: !plan.isActive } }); await load() }
    catch (e) { setErr(e.message) }
  }
  const remove = async plan => {
    if (!(await confirm(`Delete plan ${plan.name}?`, { title: 'Delete subscription plan', confirmLabel: 'Delete plan', destructive: true }))) return
    try { await api(`/plans/${plan._id}`, { method: 'DELETE' }); await load() }
    catch (e) { setErr(e.message) }
  }
  const activeModules = modules.filter(module => module.isActive)
  const allSelected = activeModules.length > 0 && activeModules.every(module => form.modules.includes(module.key))
  const selectAll = () => {
    const activeKeys = activeModules.map(module => module.key)
    setForm({ ...form, modules: allSelected
      ? form.modules.filter(key => !activeKeys.includes(key))
      : [...new Set([...form.modules, ...activeKeys])] })
  }
  const toggleModule = key => setForm({ ...form, modules: form.modules.includes(key) ? form.modules.filter(value => value !== key) : [...form.modules, key] })
  const moduleName = key => modules.find(module => module.key === key)?.name || humanize(key)

  const save = async event => {
    event.preventDefault()
    setErr('')
    try {
      const { _id, createdAt, updatedAt, __v, code, ...rest } = form
      if (editId) {
        const response = await api(`/plans/${editId}`, { method: 'PATCH', body: { ...rest, applyToSchools: apply } })
        setNote(response.message || 'Plan updated.')
      } else {
        await api('/plans', { method: 'POST', body: form })
      }
      setShow(false)
      await load()
    } catch (e) { setErr(e.message) }
  }

  return <>
    {note && <div className="inline-success" style={{ marginBottom: 12 }}>{note}</div>}
    <PageHeader title="Subscription plans" description="Choose active modules for each plan. Inactive modules are unavailable to new assignments." action={<button className="primary-button" onClick={() => open()}><Plus size={17} /> Create plan</button>} />
    {err && <div className="form-error">{err}</div>}
    <div className="plans-grid">{plans.map(plan => <section className="panel pricing-card" key={plan._id}>
      <div className="pricing-top"><span className="plan-tag">{plan.name}{!plan.isActive && ' · inactive'}</span><span className="plan-school-count">{plan.maxBranches} branch(es) · {plan.maxStudents} students</span></div>
      <h2>₹{plan.price}<small> / {plan.billingCycle.toLowerCase()}</small></h2><div className="pricing-divider" /><strong className="feature-title">{plan.modules.length} modules</strong>
      <ul>{plan.modules.slice(0, 8).map(key => <li key={key}><Check size={15} />{moduleName(key)}{modules.find(module => module.key === key && !module.isActive) ? ' · inactive' : ''}</li>)}{plan.modules.length > 8 && <li>+{plan.modules.length - 8} more</li>}</ul>
      <div style={{ display: 'flex', gap: 8 }}><button className="secondary-button full-button" onClick={() => open(plan)}>Edit</button><button className="secondary-button full-button" onClick={() => toggleActive(plan)}>{plan.isActive ? 'Deactivate' : 'Activate'}</button><button className="secondary-button full-button" style={{ color: '#c53030', borderColor: '#f3c4c4' }} onClick={() => remove(plan)}>Delete</button></div>
    </section>)}</div>
    {show && <div className="modal-backdrop" onClick={() => setShow(false)}><div className="modal-card" style={{ maxHeight: '92vh', overflowY: 'auto' }} onClick={event => event.stopPropagation()}>
      <div className="modal-heading"><h2>{editId ? 'Edit' : 'Create'} plan</h2><button className="icon-button" onClick={() => setShow(false)}><X size={19} /></button></div>
      <form onSubmit={save}>
        <label className="field-label">Name<input className="plain-input" required value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
        {!editId && <label className="field-label">Code<input className="plain-input" required value={form.code} onChange={event => setForm({ ...form, code: event.target.value })} /></label>}
        <label className="field-label">Price (₹)<input className="plain-input" type="number" min="0" value={form.price} onChange={event => setForm({ ...form, price: +event.target.value })} /></label>
        <label className="field-label">Billing<select className="plain-input" value={form.billingCycle} onChange={event => setForm({ ...form, billingCycle: event.target.value })}><option>YEARLY</option><option>MONTHLY</option></select></label>
        <label className="field-label">Max students<input className="plain-input" type="number" min="1" value={form.maxStudents} onChange={event => setForm({ ...form, maxStudents: +event.target.value })} /></label>
        <label className="field-label">Max branches<input className="plain-input" type="number" min="1" value={form.maxBranches} onChange={event => setForm({ ...form, maxBranches: +event.target.value })} /></label>
        <div className="field-label"><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span>Modules ({form.modules.length} selected)</span><label style={{ fontSize: 12, fontWeight: 700, color: '#6b61d7', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}><input type="checkbox" checked={allSelected} disabled={!activeModules.length} onChange={selectAll} /> Select all active</label></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>{modules.map(module => <label key={module.key} style={{ fontSize: 13, opacity: module.isActive ? 1 : .55 }}><input type="checkbox" disabled={!module.isActive} checked={form.modules.includes(module.key)} onChange={() => toggleModule(module.key)} /> {module.name}{!module.isActive && ' (inactive)'}</label>)}</div>
        </div>
        {err && <div className="form-error" style={{ marginTop: 0 }}>{err}</div>}
        {editId && <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13, margin: '14px 0 4px', lineHeight: 1.5 }}><input type="checkbox" style={{ width: 18, height: 18, marginTop: 2 }} checked={apply} onChange={event => setApply(event.target.checked)} /><span><strong>Also apply to the {form.schoolCount || 0} school(s) already on this plan</strong><br /><span style={{ color: '#64748b' }}>Their menus and User roles follow these modules and limits. This replaces any per-school “Module access” changes. Untick to affect only new subscriptions.</span></span></label>}
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShow(false)}>Cancel</button><button className="primary-button">Save plan</button></div>
      </form>
    </div></div>}
  </>
}
