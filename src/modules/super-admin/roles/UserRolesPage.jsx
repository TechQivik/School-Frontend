import { useCallback, useEffect, useState } from 'react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, OkBox, humanize } from '../../../components/common/ui'
import { api } from '../../../api/client'
import TeacherAccessPanel from './TeacherAccessPanel'
import { useConfirm } from '../../../components/common/ConfirmProvider'

const ACTIONS = ['view', 'create', 'edit', 'delete']
const WHO = { SUPER_ADMIN: 'the Super Admin', SCHOOL_ADMIN: 'the School Admin' }

// Super Admin (base '/admin'): choose a school -> configure the School Admin, Principal, and Correspondent. Leadership access is capped by the School Admin's modules.
// School Admin (base '/school'): decide which modules the school's TEACHER and PARENT logins see (only from what the School Admin has itself).
function RolesBoard({ base }) {
  const confirm = useConfirm()
  const isSuper = base === '/admin'
  const [schools, setSchools] = useState([]), [schoolId, setSchoolId] = useState('')
  const [data, setData] = useState(null), [role, setRole] = useState(isSuper ? 'SCHOOL_ADMIN' : 'TEACHER'), [draft, setDraft] = useState({})
  const [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  const q = isSuper ? `?schoolId=${schoolId}` : ''

  useEffect(() => { if (isSuper) api('/schools?limit=100').then(r => setSchools(r.data.items)).catch(e => setErr(e.message)) }, [isSuper])
  const load = useCallback(() => {
    if (isSuper && !schoolId) { setData(null); return Promise.resolve() }
    return api(`${base}/roles${q}`).then(r => setData(r.data)).catch(e => setErr(e.message))
  }, [base, q, isSuper, schoolId])
  useEffect(() => { setOk(''); setErr(''); load() }, [load])
  useEffect(() => { if (data) setDraft(data.matrix[role] || {}) }, [role, data])

  const cur = data?.roles.find(r => r.key === role)
  const editable = !!cur?.editable
  const ceiling = data?.ceiling?.[role] || null
  const can = (m, a) => !ceiling || ceiling[m]?.includes(a)
  const toggle = (m, a) => editable && can(m, a) && setDraft(d => {
    const s = new Set(d[m] || []); s.has(a) ? s.delete(a) : s.add(a)
    if (a !== 'view' && s.size) s.add('view'); if (a === 'view' && !s.has('view')) s.clear()
    return { ...d, [m]: [...s] }
  })
  const setFullAccess = () => editable && setDraft(Object.fromEntries(visible.map(m => [m, ACTIONS.filter(a => can(m, a))])))
  const run = async (fn, msg) => { setBusy(true); setErr(''); setOk(''); try { await fn(); setOk(msg); await load() } catch (e) { setErr(e.message) } finally { setBusy(false) } }
  const save = () => {
    const permissions = Object.fromEntries(visible.map(module => [module, draft[module] || []]))
    return run(() => api(`${base}/roles/${role}/permissions${q}`, { method: 'PUT', body: { permissions } }), isSuper ? `Saved. ${cur.label} logins will see these menus after their next login.` : `Saved. ${cur.label} logins will see these menus after their next login.`)
  }
  const reset = async () => {
    const message = isSuper && role === 'SCHOOL_ADMIN'
      ? 'Give this school admin full access to every module in the plan again?'
      : isSuper && ['PRINCIPAL', 'CORRESPONDENT'].includes(role)
        ? `Reset ${cur.label} access to the School Admin's current module access?`
        : `Reset ${cur.label} menus to the defaults?`
    if (await confirm(message, { title: 'Reset menu permissions', confirmLabel: 'Reset permissions' })) {
      await run(() => api(`${base}/roles/${role}/reset${q}`, { method: 'POST' }), 'Reset to defaults.')
    }
  }
  const visible = data ? data.modules.filter(m => !ceiling || (['PRINCIPAL', 'CORRESPONDENT'].includes(role) ? ceiling[m]?.includes('view') : (ceiling[m] || []).length)) : []
  const shown = visible.filter(m => (draft[m] || []).includes('view')).length

  return <>
    <OkBox msg={ok} /><ErrorBox msg={err} />
    {isSuper && <section className="panel" style={{ marginBottom: 16 }}><label className="field-label" style={{ maxWidth: 420 }}><span>School</span>
      <select className="plain-input" value={schoolId} onChange={e => { setSchoolId(e.target.value); setRole('SCHOOL_ADMIN') }}><option value="">Select a school</option>{schools.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}</select></label>
      <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--muted)' }}>Set the School Admin, Principal, and Correspondent module access. Principal and Correspondent access cannot exceed the School Admin’s enabled modules. Only modules in the school’s plan are listed.</p></section>}
    {isSuper && !schoolId && <div className="empty-state">Choose a school to set its School Admin menus and to see what its teachers and parents have been given.</div>}

    {data && <>
      <div className="module-grid" style={{ gridTemplateColumns: `repeat(${data.roles.length},1fr)`, marginBottom: 16 }}>{data.roles.map(r => <button key={r.key} className="module-card" style={{ flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', borderColor: r.key === role ? 'var(--b500)' : undefined, boxShadow: r.key === role ? '0 0 0 3px rgba(59,130,246,.18)' : undefined }} onClick={() => setRole(r.key)}>
        <strong style={{ fontSize: 14 }}>{r.label}</strong>
        <span style={{ fontSize: 12, color: 'var(--muted)' }}>{r.userCount} login(s) · {r.editable ? 'You can edit' : r.managedBy ? `View only · set by ${WHO[r.managedBy]}` : 'Fixed'}</span>
        <span style={{ fontSize: 11, color: 'var(--muted)' }}>{r.description}</span></button>)}</div>

      {role === 'STUDENT' ? <div className="empty-state">Student access is fixed by the system: a student only ever sees their own records (mobile app).</div> :
        <section className="panel listing-panel"><div className="panel-heading"><div><h3>{cur.label} menus{editable ? '' : ' (view only)'}</h3>
          <p>{editable ? `Tick View for every module that should appear in the menu. ${shown} module(s) will be shown.` : `${shown} module(s) are shown to ${cur.label} logins. Only ${WHO[cur.managedBy] || 'the system'} can change this.`}{role === 'PARENT' ? ' Parents use the mobile app and only ever see their own child.' : ''}</p></div>
          {editable && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{role === 'TEACHER' && <button className="secondary-button" disabled={busy} onClick={setFullAccess}>Full access</button>}<button className="secondary-button" disabled={busy} onClick={reset}>Reset to default</button><button className="primary-button" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save menus'}</button></div>}</div>
          {!visible.length ? <div className="empty-state">No modules available.{!isSuper ? ' Your plan or the Super Admin has not enabled any.' : ''}</div> :
            <div className="table-scroll"><table className="data-table"><thead><tr><th>Module (menu)</th>{ACTIONS.map(a => <th key={a} style={{ textAlign: 'center' }}>{a}</th>)}</tr></thead>
              <tbody>{visible.map(m => <tr key={m}><td><strong>{data.moduleLabels?.[m] || humanize(m)}</strong>
                {!!data.moduleScreens?.[m]?.length && <span className="muted-line" style={{ display: 'block' }}>Screens: {data.moduleScreens[m].map(screen => screen.name).join(', ')}</span>}
              </td>{ACTIONS.map(a => <td key={a} style={{ textAlign: 'center' }}>
                <input type="checkbox" style={{ width: 18, height: 18, opacity: can(m, a) ? 1 : 0.25 }} disabled={!editable || !can(m, a)} checked={(draft[m] || []).includes(a)} onChange={() => toggle(m, a)} /></td>)}</tr>)}</tbody></table></div>}
        </section>}
    </>}
  </>
}

export default function UserRolesPage({ base = '/admin' }) {
  const isSchool = base === '/school'
  const [tab, setTab] = useState('roles')
  return <>
    <PageHeader title="User roles" description={isSchool ? 'Choose which menus your teachers and parents see. Parents use the mobile app.' : 'Choose a school, then configure the School Admin, Principal, and Correspondent module access. Teacher and parent menus are set by the School Admin.'} />
    {isSchool && <div className="chip-row"><button className={tab === 'roles' ? 'on' : ''} onClick={() => setTab('roles')}>Teacher & Parent menus</button><button className={tab === 'teacher' ? 'on' : ''} onClick={() => setTab('teacher')}>Individual teacher</button></div>}
    {isSchool && tab === 'teacher' ? <TeacherAccessPanel base={base} /> : <RolesBoard base={base} />}
  </>
}
