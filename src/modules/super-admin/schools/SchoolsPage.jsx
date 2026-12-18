import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Search, School } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, Modal, OkBox, Pager, RowButtons } from '../../../components/common/ui'
import { api } from '../../../api/client'
import { useConfirm } from '../../../components/common/ConfirmProvider'

const BRAND_PRESETS = {
  BLUE: { buttonColor: '#1d63ed', textColor: '#0f1e3d', backgroundColor: '#f2f6fd' },
  GREEN: { buttonColor: '#10a77a', textColor: '#123b31', backgroundColor: '#f1faf5' },
  VIOLET: { buttonColor: '#7957d5', textColor: '#31245b', backgroundColor: '#f7f5fc' },
  ROSE: { buttonColor: '#d34b7b', textColor: '#51283a', backgroundColor: '#fff6f9' },
  AMBER: { buttonColor: '#d18413', textColor: '#4c3518', backgroundColor: '#fffaf0' },
}
const blank = { name: '', code: '', city: '', state: 'Tamil Nadu', phone: '', address: '', adminName: '', adminEmail: '', adminPassword: '', planId: '', theme: 'BLUE', branding: { ...BRAND_PRESETS.BLUE } }
export default function SchoolsPage() {
  const confirm = useConfirm()
  const [sp, setSp] = useSearchParams(), statusFilter = sp.get('status') || ''
  const [rows, setRows] = useState([]), [pg, setPg] = useState(null), [page, setPage] = useState(1), [plans, setPlans] = useState([]), [search, setSearch] = useState('')
  const [dlg, setDlg] = useState(null), [f, setF] = useState(blank), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false), [del, setDel] = useState(null), [code, setCode] = useState('')
  const load = useCallback(() => api(`/schools?limit=15&page=${page}${search ? `&search=${encodeURIComponent(search)}` : ''}${statusFilter ? `&status=${statusFilter}` : ''}`).then(r => { setRows(r.data.items); setPg(r.data.pagination) }).catch(e => setErr(e.message)), [page, search, statusFilter])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])
  useEffect(() => { api('/plans').then(r => setPlans(r.data.items.filter(p => p.isActive))).catch(() => {}) }, [])
  const open = async s => {
    setErr('')
    if (!s) { setF(blank); setDlg({}); return }
    setBusy(true)
    try {
      const response = await api(`/schools/${s._id}`)
      const { school, admin } = response.data
      setF({
        name: school.name, city: school.city || '', state: school.state || '', phone: school.phone || '',
        address: school.address || '', email: school.email || '', adminName: admin?.name || '',
        adminEmail: admin?.email || '', adminPassword: '',
        theme: school.theme || 'BLUE', branding: { ...BRAND_PRESETS[school.theme] || BRAND_PRESETS.BLUE, ...school.branding },
      })
      setDlg({ edit: school, hasAdmin: !!admin })
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const save = async e => { e.preventDefault(); setBusy(true); setErr('')
    try {
      if (dlg.edit) {
        const body = { ...f }
        if (!dlg.hasAdmin) { delete body.adminName; delete body.adminEmail; delete body.adminPassword }
        await api(`/schools/${dlg.edit._id}`, { method: 'PATCH', body })
      } else await api('/schools', { method: 'POST', body: f })
      setOk(dlg.edit ? 'School updated.' : 'School created with main branch, admin login and subscription.'); setDlg(null); load() } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  const setStatus = async (id, status) => {
    if (status === 'SUSPENDED' && !(await confirm('Suspend this school? Its logins stop working and its subscription is suspended too. Set it back to Active to restore both.', { title: 'Suspend school', confirmLabel: 'Suspend', destructive: true }))) return load()
    try { const r = await api(`/schools/${id}/status`, { method: 'PATCH', body: { status } }); setErr(''); setOk(r.message || 'School status updated.'); load() } catch (x) { setErr(x.message) } }
  const doDelete = async e => { e.preventDefault(); setBusy(true); setErr('')
    try { const r = await api(`/schools/${del._id}`, { method: 'DELETE', body: { confirmCode: code } }); setOk(r.message); setDel(null); setCode(''); load() } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  const inp = (k, label, type = 'text', req = true) => <label className="field-label">{label}<input className="plain-input" type={type} required={req} value={f[k] ?? ''} onChange={e => setF({ ...f, [k]: e.target.value })} /></label>
  const setBranding = (key, value) => setF(current => ({ ...current, branding: { ...current.branding, [key]: value } }))
  const setTemplate = theme => setF(current => ({ ...current, theme, branding: { ...BRAND_PRESETS[theme] } }))
  return <><PageHeader title="Schools" description="Create, edit, suspend or delete schools." action={<button className="primary-button" onClick={() => open()}><Plus size={17} /> Add school</button>} />
    <OkBox msg={ok} /><ErrorBox msg={!dlg && !del ? err : ''} />
    <section className="panel listing-panel"><div className="list-toolbar"><div className="search-box list-search"><Search size={16} /><input placeholder="Search schools…" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} /></div>
        <select className="plain-input" style={{ width: 160 }} value={statusFilter} onChange={e => { e.target.value ? setSp({ status: e.target.value }) : setSp({}); setPage(1) }}><option value="">All statuses</option><option>ACTIVE</option><option>PENDING</option><option>SUSPENDED</option></select></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>School</th><th>Code</th><th>City</th><th>Status</th><th className="action-col">Action</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r._id}><td><div className="school-cell"><div className="school-avatar blue"><School size={17} /></div><strong>{r.name}</strong></div></td><td>{r.code}</td><td>{r.city || '—'}</td>
          <td><select className="plain-input" style={{ width: 140, height: 36 }} value={r.status} onChange={e => setStatus(r._id, e.target.value)}><option>ACTIVE</option><option>PENDING</option><option>SUSPENDED</option></select></td>
          <td><RowButtons onEdit={() => open(r)} onDelete={() => { setErr(''); setCode(''); setDel(r) }} /></td></tr>)}</tbody></table>
        {!rows.length && <div className="empty-state">No schools yet.</div>}</div><Pager pagination={pg} onPage={setPage} /></section>
    {dlg && <Modal title={dlg.edit ? `Edit ${dlg.edit.name}` : 'Add a school'} subtitle={dlg.edit ? `Code ${dlg.edit.code} cannot be changed` : 'Creates main branch, admin login and subscription.'} onClose={() => setDlg(null)}>
      <form onSubmit={save}>{inp('name', 'School name')}{!dlg.edit && inp('code', 'School code')}{inp('city', 'City', 'text', false)}{inp('state', 'State', 'text', false)}{inp('phone', 'Phone', 'text', false)}{inp('address', 'Address', 'text', false)}
        <div className="school-branding-fields">
          <label className="field-label">UI template<select className="plain-input" value={f.theme || 'BLUE'} onChange={e => setTemplate(e.target.value)}>
            <option value="BLUE">Ocean blue</option><option value="GREEN">Emerald green</option><option value="VIOLET">Royal violet</option><option value="ROSE">Rose</option><option value="AMBER">Warm amber</option>
          </select></label>
          {Object.entries({ buttonColor: 'Button colour', textColor: 'Text colour', backgroundColor: 'Background colour' }).map(([key, label]) => <label className="field-label" key={key}>{label}<input className="plain-input" aria-label={label} type="color" value={f.branding?.[key] || BRAND_PRESETS[f.theme || 'BLUE'][key]} onChange={e => setBranding(key, e.target.value)} /></label>)}
          <div className="school-branding-preview" style={{ backgroundColor: f.branding.backgroundColor, color: f.branding.textColor }}>
            <span style={{ backgroundColor: f.branding.buttonColor }} /><p><strong>School theme preview</strong><br />Buttons, text and workspace background</p>
          </div>
        </div>
        {(!dlg.edit || dlg.hasAdmin) && <>{inp('adminName', 'Admin name')}{inp('adminEmail', 'Admin email', 'email')}{inp('adminPassword', dlg.edit ? 'New admin password (leave blank to keep current)' : 'Admin password (10+ chars)', 'password', !dlg.edit)}
        {dlg.edit && <small className="muted-line">Passwords are not displayed. Enter a new password only when you want to reset it.</small>}</>}
        {!dlg.edit && <>
          <label className="field-label">Plan<select className="plain-input" required value={f.planId} onChange={e => setF({ ...f, planId: e.target.value })}><option value="">Select plan</option>{plans.map(p => <option key={p._id} value={p._id}>{p.name} — ₹{p.price}/{p.billingCycle.toLowerCase()}</option>)}</select></label></>}
        <ErrorBox msg={err} /><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDlg(null)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div></form></Modal>}
    {del && <Modal title="Delete school permanently" subtitle="This removes the school and ALL its data." onClose={() => setDel(null)}>
      <form onSubmit={doDelete}><p style={{ fontSize: 13, lineHeight: 1.6, margin: 0 }}>Branches, logins, subscriptions, students, fees, exams and every other record of <strong>{del.name}</strong> will be erased and cannot be recovered. To suspend instead, change its status. Type the code <strong>{del.code}</strong> to confirm.</p>
        <input className="plain-input" autoFocus placeholder={del.code} value={code} onChange={e => setCode(e.target.value)} /><ErrorBox msg={err} />
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDel(null)}>Cancel</button><button className="primary-button" style={{ background: '#c53030', boxShadow: 'none' }} disabled={busy || code.toUpperCase() !== del.code}>{busy ? 'Deleting…' : 'Delete forever'}</button></div></form></Modal>}</>
}
