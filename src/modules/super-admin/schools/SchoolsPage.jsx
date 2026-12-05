import { useCallback, useEffect, useState } from 'react'
import { Plus, Search, School, X } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { api } from '../../../api/client'
const blank = { name: '', code: '', city: '', state: 'Tamil Nadu', adminName: '', adminEmail: '', adminPassword: '', planId: '' }
export default function SchoolsPage() {
  const [rows, setRows] = useState([]), [plans, setPlans] = useState([]), [search, setSearch] = useState(''), [show, setShow] = useState(false)
  const [f, setF] = useState(blank), [err, setErr] = useState(''), [saving, setSaving] = useState(false)
  const load = useCallback(() => api(`/schools?limit=100${search ? `&search=${encodeURIComponent(search)}` : ''}`).then(r => setRows(r.data.items)).catch(e => setErr(e.message)), [search])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])
  useEffect(() => { api('/plans').then(r => setPlans(r.data.items.filter(p => p.isActive))).catch(() => {}) }, [])
  const create = async e => { e.preventDefault(); setSaving(true); setErr('')
    try { await api('/schools', { method: 'POST', body: f }); setShow(false); setF(blank); load() } catch (x) { setErr(x.message) } finally { setSaving(false) } }
  const setStatus = async (id, status) => { try { await api(`/schools/${id}/status`, { method: 'PATCH', body: { status } }); load() } catch (x) { setErr(x.message) } }
  const inp = (k, label, type = 'text') => <label className="field-label">{label}<input className="plain-input" type={type} required value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>
  return <><PageHeader eyebrow="SAAS MANAGEMENT" title="Schools" description="Create schools with their first branch, admin login and subscription." action={<button className="primary-button" onClick={() => setShow(true)}><Plus size={17} /> Add school</button>} />
    {err && <div className="form-error">{err}</div>}
    <section className="panel listing-panel"><div className="list-toolbar"><div className="search-box list-search"><Search size={16} /><input placeholder="Search schools..." value={search} onChange={e => setSearch(e.target.value)} /></div></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>School</th><th>Code</th><th>City</th><th>Status</th><th>Change status</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r._id}><td><div className="school-cell"><div className="school-avatar blue"><School size={17} /></div><strong>{r.name}</strong></div></td><td>{r.code}</td><td>{r.city || '—'}</td>
          <td><span className={`status-pill ${r.status.toLowerCase()}`}><i />{r.status}</span></td>
          <td><select className="plain-input" value={r.status} onChange={e => setStatus(r._id, e.target.value)}><option>ACTIVE</option><option>PENDING</option><option>SUSPENDED</option></select></td></tr>)}</tbody></table>
        {!rows.length && <div className="empty-state">No schools yet.</div>}</div></section>
    {show && <div className="modal-backdrop" onClick={() => setShow(false)}><div className="modal-card" onClick={e => e.stopPropagation()}>
      <div className="modal-heading"><div><h2>Add a school</h2><p>Creates main branch, admin and subscription.</p></div><button className="icon-button" onClick={() => setShow(false)}><X size={19} /></button></div>
      <form onSubmit={create}>{inp('name', 'School name')}{inp('code', 'School code')}{inp('city', 'City')}{inp('adminName', 'Admin name')}{inp('adminEmail', 'Admin email', 'email')}{inp('adminPassword', 'Admin password (10+ chars)', 'password')}
        <label className="field-label">Plan<select className="plain-input" required value={f.planId} onChange={e => setF({ ...f, planId: e.target.value })}><option value="">Select plan</option>{plans.map(p => <option key={p._id} value={p._id}>{p.name} — ₹{p.price}/{p.billingCycle.toLowerCase()}</option>)}</select></label>
        {err && <div className="form-error">{err}</div>}
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShow(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? 'Creating…' : 'Create school'}</button></div></form></div></div>}</>
}
