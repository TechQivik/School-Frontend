import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import AccountSettings from '../../../components/common/AccountSettings'
import { ErrorBox, OkBox, fetchTenant, resetTenantCache } from '../../../components/common/ui'
import { logoToJpeg } from '../../../lib/logoTools'
import { useConfirm } from '../../../components/common/ConfirmProvider'
import { api } from '../../../api/client'
import { useAuth } from '../../../context/AuthContext'
import { isSchoolAdminRole } from '../../../utils/roles'
import OnlinePaymentSettings from '../payments/OnlinePaymentSettings'

const refreshTenant = () => fetchTenant().then(data => data && window.dispatchEvent(new CustomEvent('school-tenant-updated', { detail: data }))).catch(() => {})

export default function SchoolSettingsPage() {
  const { user } = useAuth()
  const [s, setS] = useState(null), [ok, setOk] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const isAdmin = isSchoolAdminRole(user)
  const confirm = useConfirm()
  useEffect(() => { if (isAdmin) api('/school/profile').then(r => setS(r.data.school)).catch(e => setErr(e.message)) }, [isAdmin])
  const save = async e => { e.preventDefault(); setBusy(true); setErr(''); setOk('')
    try { const r = await api('/school/profile', { method: 'PATCH', body: s }); setS(r.data.school); setOk('School details saved.') } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  const set = (k, v) => setS({ ...s, [k]: v })
  const fileRef = useRef(null), [logoBusy, setLogoBusy] = useState(false)
  // Logo is saved straight away (no need to press Save school details); the sidebar picks it up at once.
  const saveLogo = async logoUrl => {
    setLogoBusy(true); setErr(''); setOk('')
    try { const r = await api('/school/profile', { method: 'PATCH', body: { logoUrl } }); setS(cur => ({ ...cur, logoUrl: r.data.school.logoUrl || '' })); resetTenantCache(); refreshTenant(); setOk(logoUrl ? 'School logo updated.' : 'School logo removed.') }
    catch (x) { setErr(x.message) } finally { setLogoBusy(false) }
  }
  const pickLogo = async e => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; try { await saveLogo(await logoToJpeg(file)) } catch (x) { setErr(x.message) } }
  const removeLogo = async () => { if (await confirm('Remove the school logo? The default logo will be shown instead.', { title: 'Remove logo', confirmLabel: 'Remove', destructive: true })) saveLogo('') }
  return <><PageHeader title="Settings" description="Your account and your school's details." /><AccountSettings />
    {isAdmin && <section className="panel" style={{ marginTop: 17 }}><div className="panel-heading"><div><h3>School details</h3><p>{s ? `School code ${s.code} (cannot be changed)` : ''}</p></div></div>
      {s && <div className="school-logo-setting">
        <img src={s.logoUrl || '/logo.png'} alt="School logo" />
        <div><strong>School profile logo</strong><span>{s.logoUrl ? 'Shown in the menu, the app and on report cards.' : 'No logo uploaded yet — the default logo is shown.'}</span>
          <div className="school-logo-actions"><input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pickLogo} />
            <button type="button" className="secondary-button" disabled={logoBusy} onClick={() => fileRef.current?.click()}><ImagePlus size={15} /> {s.logoUrl ? 'Edit logo' : 'Upload logo'}</button>
            {s.logoUrl && <button type="button" className="secondary-button danger" disabled={logoBusy} onClick={removeLogo}><Trash2 size={15} /> Remove</button>}</div></div></div>}
      {s && <form onSubmit={save} style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 14, marginTop: 18 }}>
        <label className="field-label">School name<input className="plain-input" required value={s.name || ''} onChange={e => set('name', e.target.value)} /></label>
        <label className="field-label">Email<input className="plain-input" type="email" value={s.email || ''} onChange={e => set('email', e.target.value)} /></label>
        <label className="field-label">Phone<input className="plain-input" value={s.phone || ''} onChange={e => set('phone', e.target.value)} /></label>
        <label className="field-label">City<input className="plain-input" value={s.city || ''} onChange={e => set('city', e.target.value)} /></label>
        <label className="field-label">State<input className="plain-input" value={s.state || ''} onChange={e => set('state', e.target.value)} /></label>
        <label className="field-label">Country<input className="plain-input" value={s.country || ''} onChange={e => set('country', e.target.value)} /></label>
        <label className="field-label" style={{ gridColumn: '1/-1' }}>Address<input className="plain-input" value={s.address || ''} onChange={e => set('address', e.target.value)} /></label>
        <div style={{ gridColumn: '1/-1' }}><OkBox msg={ok} /><ErrorBox msg={err} /><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save school details'}</button></div></form>}
      {!s && <ErrorBox msg={err} />}</section>}
    {isAdmin && !user.subscriptionExpired && <OnlinePaymentSettings />}</>
}
