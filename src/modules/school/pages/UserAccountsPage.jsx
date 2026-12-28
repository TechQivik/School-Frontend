import { useCallback, useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, Modal, OkBox, Pager, RowButtons, label, useTenant } from '../../../components/common/ui'
import { api } from '../../../api/client'
import { useConfirm } from '../../../components/common/ConfirmProvider'
import { isSchoolAdminRole } from '../../../utils/roles'

const BASE_ROLES = ['TEACHER', 'PARENT', 'STUDENT', 'DRIVER']
// Transport Logistics add-on: Transport Manager (website + app) and Bus attendant (app only)
const LOGISTICS_ROLES = ['TRANSPORT_MANAGER', 'ATTENDANT']
const NO_CHILDREN = ['TEACHER', 'DRIVER', ...LOGISTICS_ROLES]
const roleLabel = role => ({ TEACHER: 'Teaching Staff', DRIVER: 'Bus driver (app only)', TRANSPORT_MANAGER: 'Transport manager', ATTENDANT: 'Bus attendant (app only)' })[role] || label(role)
const blank = { name: '', email: '', password: '', role: 'TEACHER', phone: '', studentIds: [], classIds: [], branchId: '', teacherId: '' }
export default function UserAccountsPage() {
  const confirm = useConfirm()
  const tenant = useTenant()
  const ROLES = (tenant?.modules || []).includes('LOGISTICS') ? [...BASE_ROLES, ...LOGISTICS_ROLES] : BASE_ROLES
  const [rows, setRows] = useState([]), [pagination, setPagination] = useState(null), [page, setPage] = useState(1), [role, setRole] = useState(''), [students, setStudents] = useState([]), [classes, setClasses] = useState([]), [branches, setBranches] = useState([]), [teachers, setTeachers] = useState([])
  const [dlg, setDlg] = useState(null), [f, setF] = useState(blank), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  const load = useCallback(() => api(`/school/users?limit=15&page=${page}${role ? `&role=${role}` : ''}`).then(r => { setRows(r.data.items); setPagination(r.data.pagination); setErr('') }).catch(e => setErr(e.message)), [role, page])
  useEffect(() => { load() }, [load])
  useEffect(() => { api('/school/students?limit=100').then(r => setStudents(r.data.items)).catch(() => {}); api('/school/classes?limit=100').then(r => setClasses(r.data.items)).catch(() => {}); api('/school/teachers?limit=100').then(r => setTeachers(r.data.items)).catch(() => {}); api('/branches').then(r => setBranches(r.data.items)).catch(() => {}) }, [])
  const open = u => { setErr(''); const linkedTeacher = u?.role === 'TEACHER' ? teachers.find(t => String(t.userId || '') === String(u._id) || String(t.email || '').toLowerCase() === String(u.email || '').toLowerCase()) : null; setF(u ? { name: u.name, email: u.email, password: '', role: u.role, isActive: u.isActive, studentIds: (u.children || []).map(c => c._id), classIds: (u.classIds || []).map(c => c._id), branchId: u.branchId || branches[0]?._id || '', teacherId: linkedTeacher?._id || '' } : { ...blank, branchId: branches[0]?._id || '' }); setDlg(u ? { edit: u } : {}) }
  const save = async e => { e.preventDefault(); setBusy(true); setErr('')
    try {
      if (dlg.edit) {
        const body = { name: f.name, email: f.email, isActive: f.isActive }; if (f.password) body.newPassword = f.password; if (f.branchId) body.branchId = f.branchId
        if (f.role === 'TEACHER') { body.classIds = f.classIds; if (f.teacherId) body.teacherId = f.teacherId }
        await api(`/school/users/${dlg.edit._id}`, { method: 'PATCH', body })
        if (!NO_CHILDREN.includes(f.role)) await api(`/school/users/${dlg.edit._id}/children`, { method: 'PUT', body: { studentIds: f.studentIds } })
      } else await api('/school/users', { method: 'POST', body: { name: f.name, email: f.email, password: f.password, role: f.role, branchId: f.branchId || branches[0]?._id || undefined, phone: f.phone || undefined, studentIds: NO_CHILDREN.includes(f.role) ? undefined : f.studentIds, classIds: f.role === 'TEACHER' ? f.classIds : undefined, teacherId: f.role === 'TEACHER' ? f.teacherId || undefined : undefined } })
      setOk(dlg.edit ? 'Login updated.' : 'Login created.'); setDlg(null); load()
    } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  const toggle = async u => { try { await api(`/school/users/${u._id}`, { method: 'PATCH', body: { isActive: !u.isActive } }); load() } catch (x) { setErr(x.message) } }
  const del = async u => { if (!(await confirm(`Delete the login ${u.email}? The student/parent record itself is kept.`, { title: 'Delete login', confirmLabel: 'Delete login', destructive: true }))) return; try { await api(`/school/users/${u._id}`, { method: 'DELETE' }); setOk('Login deleted.'); load() } catch (x) { setErr(x.message) } }
  const pickKid = id => setF(s => ({ ...s, studentIds: s.role === 'STUDENT' ? [id] : s.studentIds.includes(id) ? s.studentIds.filter(x => x !== id) : [...s.studentIds, id] }))
  const pickClass = id => setF(s => ({ ...s, classIds: s.classIds.includes(id) ? s.classIds.filter(x => x !== id) : [...s.classIds, id] }))
  const availableClasses = classes.filter(cls => !f.branchId || String(cls.branchId) === String(f.branchId))
  const teacherProfile = f.role === 'TEACHER' && <label className="field-label"><span>Linked Staff profile <span style={{ color: '#c65353' }}>*</span></span><select className="plain-input" required value={f.teacherId} onChange={e => setF(s => ({ ...s, teacherId: e.target.value }))}><option value="">Select teaching staff</option>{teachers.filter(t => t.staffCategory !== 'OFFICE_STAFF').map(t => <option key={t._id} value={t._id}>{t.name}{t.staffId ? ` (${t.staffId})` : ''}</option>)}</select>{!teachers.length && <span style={{ fontSize: 12, color: '#c65353' }}>No staff profiles yet. Add the teacher under Staff first.</span>}</label>
  const teacherClasses = f.role === 'TEACHER' && <div className="field-label">Assigned classes (select all that apply)<div style={{ maxHeight: 150, overflowY: 'auto', border: '1.5px solid var(--b100)', borderRadius: 11, padding: 8, display: 'grid', gap: 4 }}>
    {availableClasses.map(cls => <label key={cls._id} style={{ fontSize: 13 }}><input type="checkbox" checked={f.classIds.includes(cls._id)} onChange={() => pickClass(cls._id)} /> {cls.name}{cls.section ? ` - ${cls.section}` : ''}</label>)}
    {!availableClasses.length && <span style={{ fontSize: 12, color: '#c65353' }}>No classes in this branch yet. Add classes first.</span>}
  </div></div>
  const kids = f.role === 'TRANSPORT_MANAGER' ? <div className="plain-input" style={{ height: 'auto', padding: 10, lineHeight: 1.5 }}>The transport manager signs in on the <b>website or the app</b> and sees only <b>Transport</b> and <b>Transport Logistics</b> (vehicles, drivers, fuel, maintenance, trips, safety alerts, reports).</div>
    : f.role === 'ATTENDANT' ? <div className="plain-input" style={{ height: 'auto', padding: 10, lineHeight: 1.5 }}>The bus attendant signs in on the <b>mobile app</b>, scans students' ID cards as they board and can send SOS. Choose this login as the route's attendant in Transport.</div>
    : f.role === 'DRIVER' ? <div className="plain-input" style={{ height: 'auto', padding: 10, lineHeight: 1.5 }}>The driver signs in on the <b>mobile app</b> with this e-mail and password and sees only the Bus trip screen. Then choose this login as the route's driver in Transport.</div> : f.role === 'TEACHER' ? null : f.role === 'STUDENT'
    ? <label className="field-label">Linked student<select className="plain-input" value={f.studentIds[0] || ''} onChange={e => setF({ ...f, studentIds: e.target.value ? [e.target.value] : [] })}><option value="">Select student</option>{students.map(s => <option key={s._id} value={s._id}>{s.name} ({s.admissionNo})</option>)}</select></label>
    : <div className="field-label">Children (tick all that apply)<div style={{ maxHeight: 150, overflowY: 'auto', border: '1.5px solid var(--b100)', borderRadius: 11, padding: 8, display: 'grid', gap: 4 }}>{students.map(s => <label key={s._id} style={{ fontSize: 13 }}><input type="checkbox" checked={f.studentIds.includes(s._id)} onChange={() => pickKid(s._id)} /> {s.name} ({s.admissionNo})</label>)}{!students.length && <span style={{ fontSize: 12, color: '#c65353' }}>No students yet. Add students first.</span>}</div></div>
  return <><PageHeader title="User accounts" description="Logins for teaching staff, parents and students. Parents and students are linked to their own children, so they only see their own data." action={<button className="primary-button" onClick={() => open()}><Plus size={17} /> Add login</button>} />
    <OkBox msg={ok} /><ErrorBox msg={!dlg ? err : ''} />
    <section className="panel listing-panel"><div className="list-toolbar"><select className="plain-input" style={{ width: 200 }} value={role} onChange={e => { setRole(e.target.value); setPage(1) }}><option value="">All roles</option>{ROLES.map(r => <option key={r} value={r}>{roleLabel(r)}</option>)}</select></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Classes / linked children</th><th>Status</th><th className="action-col">Action</th></tr></thead>
        <tbody>{rows.map(u => <tr key={u._id}><td><strong>{u.name}</strong></td><td>{u.email}</td><td><span className="plan-tag standard">{roleLabel(u.role)}</span></td><td>{u.role === 'TEACHER' ? (u.classIds || []).map(c => `${c.name}${c.section ? ` - ${c.section}` : ''}`).join(', ') || 'None assigned' : (u.children || []).map(c => c.name).join(', ') || 'None linked'}</td>
          <td><span className={`status-pill ${u.isActive ? 'active' : 'suspended'}`}><i />{u.isActive ? 'ACTIVE' : 'INACTIVE'}</span></td>
          <td><RowButtons extra={!isSchoolAdminRole(u.role) && <button className="secondary-button" style={{ height: 32, padding: '0 12px', fontSize: 12 }} onClick={() => toggle(u)}>{u.isActive ? 'Deactivate' : 'Activate'}</button>} onEdit={isSchoolAdminRole(u.role) ? null : () => open(u)} onDelete={isSchoolAdminRole(u.role) ? null : () => del(u)} /></td></tr>)}</tbody></table>
        {!rows.length && <div className="empty-state">No logins yet.</div>}</div><Pager pagination={pagination} onPage={setPage} /></section>
    {dlg && <Modal title={dlg.edit ? 'Edit login' : 'Add login'} onClose={() => setDlg(null)}><form onSubmit={save}>
      {!dlg.edit && <label className="field-label">Role<select className="plain-input" value={f.role} onChange={e => setF({ ...f, role: e.target.value, studentIds: [], classIds: [], teacherId: '' })}>{ROLES.map(r => <option key={r} value={r}>{roleLabel(r)}</option>)}</select></label>}
      <label className="field-label"><span>Name <span style={{ color: '#c65353' }}>*</span></span><input className="plain-input" required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
      <label className="field-label"><span>Email (login) <span style={{ color: '#c65353' }}>*</span></span><input className="plain-input" type="email" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></label>
      <label className="field-label">{dlg.edit ? 'New password (leave blank to keep)' : 'Password (10+ characters) *'}<input className="plain-input" type="password" autoComplete="new-password" required={!dlg.edit} minLength={dlg.edit && !f.password ? 0 : 10} value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></label>
      {!dlg.edit && f.role === 'PARENT' && <label className="field-label">Phone<input className="plain-input" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></label>}
      {(branches.length > 1 || (!f.branchId && branches.length > 0)) && <label className="field-label">Branch<select className="plain-input" value={f.branchId || branches[0]._id} onChange={e => setF({ ...f, branchId: e.target.value, classIds: [] })}>{branches.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}</select></label>}
      {teacherProfile}
      {teacherClasses}
      {kids}
      {dlg.edit && <label className="field-label" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><input type="checkbox" checked={!!f.isActive} onChange={e => setF({ ...f, isActive: e.target.checked })} /> Account active</label>}
      <ErrorBox msg={err} /><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDlg(null)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div></form></Modal>}</>
}
