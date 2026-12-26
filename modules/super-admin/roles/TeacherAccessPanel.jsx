import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { ErrorBox, Modal, OkBox, humanize } from '../../../components/common/ui'
import { capWords } from '../../../utils/format'
import { api } from '../../../api/client'
import { useConfirm } from '../../../components/common/ConfirmProvider'

const ACTIONS = ['view', 'create', 'edit', 'delete']

// School -> Academic year -> Teacher -> modules.  Whatever is ticked here becomes that teacher's menu after login.
// base='/admin' (Super Admin picks any school) or '/school' (School Admin: own school).
export default function TeacherAccessPanel({ base }) {
  const confirm = useConfirm()
  const isSuper = base === '/admin'
  const [schools, setSchools] = useState([]), [schoolId, setSchoolId] = useState(''), [ctx, setCtx] = useState(null)
  const [yearId, setYearId] = useState(''), [userId, setUserId] = useState('')
  const [draft, setDraft] = useState(null), [custom, setCustom] = useState(false)
  const [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  const [add, setAdd] = useState(null)
  const root = isSuper ? `/admin/schools/${schoolId}/teacher-access` : '/school/teacher-access'

  useEffect(() => { if (isSuper) api('/schools?limit=100').then(r => setSchools(r.data.items)).catch(e => setErr(e.message)) }, [isSuper])
  const loadCtx = useCallback(() => {
    if (isSuper && !schoolId) { setCtx(null); return Promise.resolve() }
    return api(root).then(r => { setCtx(r.data); setYearId(y => y && r.data.years.some(x => x._id === y) ? y : (r.data.years.find(x => x.isCurrent) || r.data.years[0])?._id || '') }).catch(e => setErr(e.message))
  }, [root, isSuper, schoolId])
  useEffect(() => { setCtx(null); setUserId(''); setDraft(null); setErr(''); setOk(''); loadCtx() }, [schoolId])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!isSuper) loadCtx() }, [])   // eslint-disable-line react-hooks/exhaustive-deps

  const loadMatrix = useCallback(() => {
    if (!userId || !yearId) { setDraft(null); return }
    return api(`${root}/${userId}?academicYearId=${yearId}`).then(r => { setDraft(r.data.matrix); setCustom(r.data.custom) }).catch(e => setErr(e.message))
  }, [root, userId, yearId])
  useEffect(() => { setOk(''); loadMatrix() }, [loadMatrix])

  const year = ctx?.years.find(y => y._id === yearId)
  const modules = ctx?.modules || []
  const toggle = (m, a) => setDraft(d => {
    const cur = new Set(d[m] || []); cur.has(a) ? cur.delete(a) : cur.add(a)
    if (a !== 'view' && cur.size) cur.add('view'); if (a === 'view' && !cur.has('view')) cur.clear()
    return { ...d, [m]: [...cur] }
  })
  // Select all = every menu with View, Create, Edit and Delete; a column heading ticks / unticks that action for every menu
  const setAllView = on => setDraft(d => ({ ...d, ...Object.fromEntries(modules.map(m => [m, on ? [...ACTIONS] : []])) }))
  const columnOn = a => modules.length > 0 && modules.every(m => (draft?.[m] || []).includes(a))
  const toggleColumn = a => setDraft(d => {
    const on = !columnOn(a)
    return { ...d, ...Object.fromEntries(modules.map(m => { const cur = new Set(d[m] || []); if (on) { cur.add(a); cur.add('view') } else if (a === 'view') cur.clear(); else cur.delete(a); return [m, ACTIONS.filter(x => cur.has(x))] })) }
  })
  const run = async (fn, msg) => { setBusy(true); setErr(''); setOk(''); try { const r = await fn(); setOk(typeof msg === 'function' ? msg(r) : msg); await loadCtx(); await loadMatrix() } catch (e) { setErr(e.message) } finally { setBusy(false) } }
  const save = () => run(async () => {
    const permissions = Object.fromEntries(modules.map(moduleKey => [moduleKey, draft[moduleKey] || []]))
    const response = await api(`${root}/${userId}`, { method: 'PUT', body: { academicYearId: yearId, permissions } })
    if (response.data?.matrix) setDraft(response.data.matrix)
    return response
  }, r => r.message)
  const reset = async () => { if (await confirm('Remove this teacher\'s personal access for the selected year? They will follow the Teacher role setting again.', { title: 'Reset teacher access', confirmLabel: 'Reset access' })) await run(() => api(`${root}/${userId}/reset?academicYearId=${yearId}`, { method: 'POST' }), r => r.message) }
  const hasCustom = tid => ctx?.custom.some(c => String(c.userId) === String(tid) && String(c.academicYearId) === String(yearId))
  const allowedCount = useMemo(() => modules.filter(m => (draft?.[m] || []).includes('view')).length, [draft, modules])

  const saveLogin = async e => {
    e.preventDefault(); setBusy(true); setAdd(a => ({ ...a, err: '' }))
    try { const r = await api(`${root}/logins`, { method: 'POST', body: { name: add.name, email: add.email, password: add.password } }); setAdd(null); await loadCtx(); setUserId(r.data.teacher._id); setOk('Teacher login created. Now tick what they can use.') }
    catch (x) { setAdd(a => ({ ...a, err: x.message })) } finally { setBusy(false) }
  }

  return <section className="panel listing-panel">
    <div className="panel-heading"><div><h3>Teacher access</h3><p>Pick the school, the academic year and the teacher. Tick the modules this teacher may use — only those appear in the menu when they log in.</p></div></div>
    <OkBox msg={ok} /><ErrorBox msg={err} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 14, margin: '6px 0 16px' }}>
      {isSuper && <label className="field-label"><span>School</span><select className="plain-input" value={schoolId} onChange={e => setSchoolId(e.target.value)}><option value="">Select school</option>{schools.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}</select></label>}
      {ctx && <label className="field-label"><span>Academic year</span><select className="plain-input" value={yearId} onChange={e => setYearId(e.target.value)}>{!ctx.years.length && <option value="">No academic years</option>}{ctx.years.map(y => <option key={y._id} value={y._id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>)}</select></label>}
      {ctx && <label className="field-label"><span>Teacher</span><select className="plain-input" value={userId} onChange={e => setUserId(e.target.value)} disabled={!yearId}><option value="">Select teacher</option>{ctx.teachers.map(t => <option key={t._id} value={t._id}>{capWords(t.name)} ({t.email}){hasCustom(t._id) ? ' ● set' : ''}{t.isActive ? '' : ' — disabled'}</option>)}</select></label>}
    </div>
    {isSuper && !schoolId && <div className="empty-state">Choose a school to manage its teachers.</div>}
    {ctx && !ctx.years.length && <div className="empty-state">This school has no academic year yet. Add one under “Academic years” first.</div>}
    {ctx && !ctx.teachers.length && <div className="empty-state">No teacher logins in this school yet.</div>}
    {ctx && <div style={{ marginBottom: 14 }}><button className="secondary-button" onClick={() => setAdd({ name: '', email: '', password: '' })}><Plus size={15} /> Add teacher login</button></div>}

    {draft && year && <>
      {!year.isCurrent && <div className="module-note" style={{ marginBottom: 12 }}><strong>{year.name} is not the current academic year</strong><span>You can prepare access now; it starts working when this year becomes current.</span></div>}
      <div className="module-note" style={{ marginBottom: 12 }}><strong>{custom ? 'Personal access is set for this teacher' : 'Showing the Teacher role setting'}</strong><span>{allowedCount} module(s) will appear in the menu. Saving creates a personal setting for this teacher in {year.name}.</span></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Module (menu)</th>{ACTIONS.map(a => <th key={a} style={{ textAlign: 'center' }}><label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', cursor: 'pointer', textTransform: 'capitalize' }}><input type="checkbox" checked={columnOn(a)} onChange={() => toggleColumn(a)} title={`Tick ${a} for every menu`} />{a}</label></th>)}</tr></thead>
        <tbody>{modules.map(m => <tr key={m}><td><strong>{humanize(m)}</strong></td>{ACTIONS.map(a => <td key={a} style={{ textAlign: 'center' }}><input type="checkbox" style={{ width: 18, height: 18 }} checked={(draft[m] || []).includes(a)} onChange={() => toggle(m, a)} /></td>)}</tr>)}</tbody></table></div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap', marginTop: 16 }}>
        <div style={{ display: 'flex', gap: 8 }}><button className="secondary-button" onClick={() => setAllView(true)}>Select all (all rights)</button><button className="secondary-button" onClick={() => setAllView(false)}>Clear all</button></div>
        <div style={{ display: 'flex', gap: 8 }}>{custom && <button className="secondary-button" disabled={busy} onClick={reset}>Use role default</button>}<button className="primary-button" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save access'}</button></div></div>
    </>}
    {add && <Modal title="Add teacher login" subtitle="The teacher signs in at the school login page with this email and password." onClose={() => setAdd(null)}>
      <form onSubmit={saveLogin}>
        <label className="field-label">Name<input className="plain-input" required value={add.name} onChange={e => setAdd({ ...add, name: capWords(e.target.value) })} /></label>
        <label className="field-label">Email<input className="plain-input" type="email" required value={add.email} onChange={e => setAdd({ ...add, email: e.target.value })} /></label>
        <label className="field-label">Password (10+ characters)<input className="plain-input" type="password" minLength={10} required value={add.password} onChange={e => setAdd({ ...add, password: e.target.value })} /></label>
        <ErrorBox msg={add.err} /><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setAdd(null)}>Close</button><button className="primary-button" disabled={busy}>{busy ? 'Creating…' : 'Create login'}</button></div>
      </form></Modal>}
  </section>
}
