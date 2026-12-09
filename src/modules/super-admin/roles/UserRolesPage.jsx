import { useEffect, useState } from 'react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, OkBox, humanize } from '../../../components/common/ui'
import { api } from '../../../api/client'

const ACTIONS = ['view', 'create', 'edit', 'delete']
// Used by both portals. base = '/admin' (Super Admin: platform defaults) or '/school' (School Admin: this school only).
export default function UserRolesPage({ base = '/admin' }) {
  const [data, setData] = useState(null), [role, setRole] = useState('TEACHER'), [draft, setDraft] = useState({}), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  const isSchool = base === '/school'
  const load = () => api(`${base}/roles`).then(r => setData(r.data)).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])
  useEffect(() => { if (data) setDraft(data.matrix[role] || {}) }, [role, data])
  const editable = role === 'TEACHER'
  const toggle = (m, a) => editable && setDraft(d => { const cur = new Set(d[m] || []); cur.has(a) ? cur.delete(a) : cur.add(a); if (a !== 'view' && cur.size) cur.add('view'); if (a === 'view' && !cur.has('view')) cur.clear(); return { ...d, [m]: [...cur] } })
  const save = async () => { setBusy(true); setErr(''); setOk(''); try { await api(`${base}/roles/${role}/permissions`, { method: 'PUT', body: { permissions: draft } }); setOk(isSchool ? 'Saved for your school.' : 'Saved. Applies to every school that has not set its own.'); load() } catch (e) { setErr(e.message) } finally { setBusy(false) } }
  const reset = async () => { if (!confirm(isSchool ? 'Drop your school\'s settings and follow the platform default again?' : 'Reset Teacher permissions to the built-in defaults?')) return; setErr(''); try { await api(`${base}/roles/${role}/reset`, { method: 'POST' }); setOk('Reset.'); load() } catch (e) { setErr(e.message) } }
  if (!data) return <ErrorBox msg={err || ''} />
  const viewable = ['TEACHER', 'PARENT', 'STUDENT']
  return <><PageHeader title="User roles" description={isSchool ? 'Choose what Teacher logins can do in your school. Parent and Student access is fixed so a family only ever sees its own child.' : 'Platform-wide defaults for the Teacher role. A School Admin can override them for their own school. Super Admin and School Admin always have full access.'} />
    <div className="module-grid" style={{ gridTemplateColumns: `repeat(${data.roles.length},1fr)`, marginBottom: 16 }}>{data.roles.map(r => { const click = viewable.includes(r.key); return <button key={r.key} className="module-card" disabled={!click} style={{ flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left', cursor: click ? 'pointer' : 'default', borderColor: r.key === role ? 'var(--b500)' : undefined, boxShadow: r.key === role ? '0 0 0 3px rgba(59,130,246,.18)' : undefined }} onClick={() => click && setRole(r.key)}>
      <strong style={{ fontSize: 14 }}>{r.label}</strong><span style={{ fontSize: 12, color: 'var(--muted)' }}>{r.userCount} user(s){r.locked ? ' · fixed' : ''}</span><span style={{ fontSize: 11, color: 'var(--muted)' }}>{r.description}</span></button> })}</div>
    <OkBox msg={ok} /><ErrorBox msg={err} />
    {isSchool && editable && <div className="module-note" style={{ marginBottom: 14 }}><strong>{data.customised ? 'Using your school\'s own settings' : 'Using the platform defaults'}</strong><span>{data.customised ? 'Reset to follow the platform default again.' : 'Save any change to create settings just for your school.'}</span></div>}
    <section className="panel listing-panel"><div className="panel-heading"><div><h3>{role} permissions{editable ? '' : ' (read only)'}</h3><p>A module row covers every screen inside it (for example “Students” covers students, classes and subjects). Only modules in the school's plan are visible.</p></div>
      {editable && <div style={{ display: 'flex', gap: 8 }}><button className="secondary-button" onClick={reset}>{isSchool ? 'Use platform default' : 'Reset to defaults'}</button><button className="primary-button" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save permissions'}</button></div>}</div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Module</th>{ACTIONS.map(a => <th key={a} style={{ textAlign: 'center' }}>{a}</th>)}</tr></thead>
        <tbody>{data.modules.map(m => <tr key={m}><td><strong>{humanize(m)}</strong></td>{ACTIONS.map(a => <td key={a} style={{ textAlign: 'center' }}><input type="checkbox" style={{ width: 18, height: 18 }} disabled={!editable} checked={(draft[m] || []).includes(a)} onChange={() => toggle(m, a)} /></td>)}</tr>)}</tbody></table></div></section></>
}
