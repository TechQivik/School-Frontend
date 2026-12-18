import { useEffect, useState } from 'react'
import PageHeader from '../../../components/common/PageHeader'
import AccountSettings from '../../../components/common/AccountSettings'
import { ErrorBox, OkBox } from '../../../components/common/ui'
import { api } from '../../../api/client'
import { useAuth } from '../../../context/AuthContext'

export default function SchoolSettingsPage() {
  const { user } = useAuth()
  const [s, setS] = useState(null), [ok, setOk] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const isAdmin = user.role === 'SCHOOL_ADMIN'
  useEffect(() => { if (isAdmin) api('/school/profile').then(r => setS(r.data.school)).catch(e => setErr(e.message)) }, [isAdmin])
  const save = async e => { e.preventDefault(); setBusy(true); setErr(''); setOk('')
    try { const r = await api('/school/profile', { method: 'PATCH', body: s }); setS(r.data.school); if (r.data.school.theme) window.dispatchEvent(new CustomEvent('school-theme-change', { detail: r.data.school.theme })); setOk('School details saved.') } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  const set = (k, v) => setS({ ...s, [k]: v })
  return <><PageHeader title="Settings" description="Your account and your school's details." /><AccountSettings />
    {isAdmin && <section className="panel" style={{ marginTop: 17 }}><div className="panel-heading"><div><h3>School details</h3><p>{s ? `School code ${s.code} (cannot be changed)` : ''}</p></div></div>
      {s && <form onSubmit={save} style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 14, marginTop: 18 }}>
        <label className="field-label">School name<input className="plain-input" required value={s.name || ''} onChange={e => set('name', e.target.value)} /></label>
        <label className="field-label">Email<input className="plain-input" type="email" value={s.email || ''} onChange={e => set('email', e.target.value)} /></label>
        <label className="field-label">Phone<input className="plain-input" value={s.phone || ''} onChange={e => set('phone', e.target.value)} /></label>
        <label className="field-label">City<input className="plain-input" value={s.city || ''} onChange={e => set('city', e.target.value)} /></label>
        <label className="field-label">State<input className="plain-input" value={s.state || ''} onChange={e => set('state', e.target.value)} /></label>
        <label className="field-label">Country<input className="plain-input" value={s.country || ''} onChange={e => set('country', e.target.value)} /></label>
        <label className="field-label">Workspace colour theme<select className="plain-input" value={s.theme || 'BLUE'} onChange={e => set('theme', e.target.value)}>
          <option value="BLUE">Ocean blue</option><option value="GREEN">Emerald green</option><option value="VIOLET">Royal violet</option><option value="ROSE">Rose</option><option value="AMBER">Warm amber</option>
        </select></label>
        <label className="field-label" style={{ gridColumn: '1/-1' }}>Address<input className="plain-input" value={s.address || ''} onChange={e => set('address', e.target.value)} /></label>
        <div style={{ gridColumn: '1/-1' }}><OkBox msg={ok} /><ErrorBox msg={err} /><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save school details'}</button></div></form>}
      {!s && <ErrorBox msg={err} />}</section>}</>
}
