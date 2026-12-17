import { useEffect, useState } from 'react'
import PageHeader from '../../../components/common/PageHeader'
import AccountSettings from '../../../components/common/AccountSettings'
import { ErrorBox, OkBox } from '../../../components/common/ui'
import { api } from '../../../api/client'

export default function SettingsPage() {
  const [s, setS] = useState(null), [ok, setOk] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => { api('/admin/settings').then(r => setS(r.data.settings)).catch(e => setErr(e.message)) }, [])
  const save = async e => { e.preventDefault(); setBusy(true); setErr(''); setOk('')
    try { const r = await api('/admin/settings', { method: 'PUT', body: s }); setS(r.data.settings); setOk('Platform settings saved.') } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  const set = (k, v) => setS({ ...s, [k]: v })
  return <><PageHeader title="Settings" description="Your account and platform-wide settings." />
    <AccountSettings />
    <section className="panel" style={{ marginTop: 17 }}><div className="panel-heading"><div><h3>Platform settings</h3><p>Apply to the whole SaaS platform.</p></div></div>
      {s && <form onSubmit={save} style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 14, marginTop: 18 }}>
        <label className="field-label">Platform name<input className="plain-input" required value={s.platformName} onChange={e => set('platformName', e.target.value)} /></label>
        <label className="field-label">Support email<input className="plain-input" type="email" value={s.supportEmail} onChange={e => set('supportEmail', e.target.value)} /></label>
        <label className="field-label">Support phone<input className="plain-input" value={s.supportPhone} onChange={e => set('supportPhone', e.target.value)} /></label>
        <label className="field-label">Currency<select className="plain-input" value={s.currency} onChange={e => set('currency', e.target.value)}>{['INR', 'USD', 'AED', 'GBP', 'EUR'].map(c => <option key={c}>{c}</option>)}</select></label>
        <label className="field-label">Time zone<input className="plain-input" value={s.timezone} onChange={e => set('timezone', e.target.value)} /></label>
        <label className="field-label">Date format<select className="plain-input" value={s.dateFormat} onChange={e => set('dateFormat', e.target.value)}>{['DD-MM-YYYY', 'YYYY-MM-DD', 'MM-DD-YYYY'].map(c => <option key={c}>{c}</option>)}</select></label>
        <div className="module-note" style={{ gridColumn: '1/-1', margin: 0 }}>
          <label className="field-label" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><input type="checkbox" checked={s.maintenanceMode} onChange={e => set('maintenanceMode', e.target.checked)} /> <strong>Maintenance mode</strong></label>
          <span>When ON, every school login and school API call is blocked with the message below. Super Admin keeps full access.</span>
          <input className="plain-input" maxLength={300} value={s.maintenanceMessage} onChange={e => set('maintenanceMessage', e.target.value)} /></div>
        <div style={{ gridColumn: '1/-1' }}><OkBox msg={ok} /><ErrorBox msg={err} /><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save platform settings'}</button></div></form>}
      {!s && <ErrorBox msg={err} />}</section></>
}
