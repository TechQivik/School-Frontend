import { useCallback, useEffect, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, Modal, OkBox, Pager, RowButtons, label } from '../../../components/common/ui'
import { api } from '../../../api/client'
import { useAuth } from '../../../context/AuthContext'
import { useConfirm } from '../../../components/common/ConfirmProvider'

const ROLES = ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'CORRESPONDENT', 'TEACHER', 'PARENT', 'STUDENT']
const blank = { name: '', email: '', password: '', role: 'SCHOOL_ADMIN', schoolId: '', branchId: '' }
export default function AdminUsersPage() {
  const confirm = useConfirm()
  const { user: me } = useAuth()
  const [rows, setRows] = useState([]), [pg, setPg] = useState(null), [page, setPage] = useState(1), [search, setSearch] = useState(''), [role, setRole] = useState(''), [counts, setCounts] = useState({})
  const [schools, setSchools] = useState([]), [branches, setBranches] = useState([]), [dlg, setDlg] = useState(null), [f, setF] = useState(blank), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)

  const load = useCallback(() => api(`/admin/users?limit=15&page=${page}${role ? `&role=${role}` : ''}${search ? `&search=${encodeURIComponent(search)}` : ''}`)
    .then(r => { setRows(r.data.items); setPg(r.data.pagination); setCounts(r.data.roleCounts) }).catch(e => setErr(e.message)), [page, role, search])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])
  useEffect(() => { api('/schools?limit=100').then(r => setSchools(r.data.items)).catch(() => {}) }, [])
  useEffect(() => { if (f.schoolId) api(`/branches?schoolId=${f.schoolId}`).then(r => setBranches(r.data.items)).catch(() => setBranches([])); else setBranches([]) }, [f.schoolId])

  const open = u => { setErr(''); setF(u ? { name: u.name, email: u.email, password: '', role: u.role, schoolId: u.schoolId?._id || '', branchId: u.branchId?._id || '', isActive: u.isActive } : blank); setDlg(u ? { edit: u } : {}) }
  const save = async e => {
    e.preventDefault(); setBusy(true); setErr('')
    try {
      if (dlg.edit) {
        const body = { name: f.name, email: f.email, isActive: f.isActive, role: f.role }
        if (f.role !== 'SUPER_ADMIN') { body.schoolId = f.schoolId; body.branchId = f.branchId || undefined }
        if (f.password) body.newPassword = f.password
        await api(`/admin/users/${dlg.edit._id}`, { method: 'PATCH', body })
      }
      else await api('/admin/users', { method: 'POST', body: { ...f, schoolId: f.role === 'SUPER_ADMIN' ? undefined : f.schoolId, branchId: f.branchId || undefined } })
      setOk(dlg.edit ? 'User updated.' : 'User created.'); setDlg(null); load()
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const toggle = async u => { try { await api(`/admin/users/${u._id}`, { method: 'PATCH', body: { isActive: !u.isActive } }); load() } catch (x) { setErr(x.message) } }
  const del = async u => { if (!(await confirm(`Delete ${u.email}? This cannot be undone.`, { title: 'Delete user', confirmLabel: 'Delete user', destructive: true }))) return; try { await api(`/admin/users/${u._id}`, { method: 'DELETE' }); setOk('User deleted.'); load() } catch (x) { setErr(x.message) } }
  const isSelf = u => u._id === me.id

  return <><PageHeader title="Admin users" description="Owner-level control of every login on the platform: add other Super Admins, create a school's School Admin, Principal, or Correspondent, reset a forgotten password, or deactivate any account. Day-to-day teacher / parent logins are created by each school in its own User accounts." action={<button className="primary-button" onClick={() => open()}><Plus size={17} /> Add user</button>} />
    <div className="stats-mini">{['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'CORRESPONDENT', 'TEACHER', 'PARENT'].map(r => <div key={r}><span>{label(r)}</span><strong>{counts[r] || 0}</strong></div>)}</div>
    <OkBox msg={ok} /><ErrorBox msg={!dlg ? err : ''} />
    <section className="panel listing-panel"><div className="list-toolbar"><div className="search-box list-search"><Search size={16} /><input placeholder="Search name or email…" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} /></div>
      <select className="plain-input" style={{ width: 190 }} value={role} onChange={e => { setRole(e.target.value); setPage(1) }}><option value="">All roles</option>{ROLES.map(r => <option key={r} value={r}>{label(r)}</option>)}</select></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>School</th><th>Status</th><th className="action-col">Action</th></tr></thead>
        <tbody>{rows.map(u => <tr key={u._id}><td><strong>{u.name}</strong>{isSelf(u) && ' (you)'}</td><td>{u.email}</td><td><span className="plan-tag standard">{label(u.role)}</span></td><td>{u.schoolId?.name || '—'}</td>
          <td><span className={`status-pill ${u.isActive ? 'active' : 'suspended'}`}><i />{u.isActive ? 'ACTIVE' : 'INACTIVE'}</span></td>
          <td><RowButtons extra={!isSelf(u) && <button className="secondary-button" style={{ height: 32, padding: '0 12px', fontSize: 12 }} onClick={() => toggle(u)}>{u.isActive ? 'Deactivate' : 'Activate'}</button>} onEdit={() => open(u)} onDelete={isSelf(u) ? null : () => del(u)} /></td></tr>)}</tbody></table>
        {!rows.length && <div className="empty-state">No users found.</div>}</div><Pager pagination={pg} onPage={setPage} /></section>
    {dlg && <Modal title={dlg.edit ? 'Edit user' : 'Add user'} onClose={() => setDlg(null)}><form onSubmit={save}>
      <label className="field-label">Name<input className="plain-input" required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
      <label className="field-label">Email<input className="plain-input" type="email" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></label>
      <label className="field-label">{dlg.edit ? 'New password (leave blank to keep current)' : 'Password (10+ characters)'}<input className="plain-input" type="password" autoComplete="new-password" placeholder={dlg.edit ? 'Enter only to reset password' : ''} required={!dlg.edit} minLength={dlg.edit && !f.password ? 0 : 10} value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></label>
      <label className="field-label">Role<select className="plain-input" disabled={dlg.edit && isSelf(dlg.edit)} value={f.role} onChange={e => setF({ ...f, role: e.target.value })}>{ROLES.map(r => <option key={r} value={r}>{label(r)}</option>)}</select></label>
      {f.role !== 'SUPER_ADMIN' && <><label className="field-label">School<select className="plain-input" required value={f.schoolId} onChange={e => setF({ ...f, schoolId: e.target.value, branchId: '' })}><option value="">Select school</option>{schools.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}</select></label>
        <label className="field-label">Branch<select className="plain-input" value={f.branchId} onChange={e => setF({ ...f, branchId: e.target.value })}><option value="">Main branch</option>{branches.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}</select></label></>}
      {dlg.edit && !isSelf(dlg.edit) && <label className="field-label" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><input type="checkbox" checked={!!f.isActive} onChange={e => setF({ ...f, isActive: e.target.checked })} /> Account active</label>}
      <ErrorBox msg={err} /><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDlg(null)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div></form></Modal>}</>
}
