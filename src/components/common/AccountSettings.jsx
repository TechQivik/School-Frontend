import { useState } from 'react'
import { api } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { ErrorBox, OkBox } from './ui'

// Profile + change password: works for every role.
export default function AccountSettings() {
  const { user } = useAuth()
  const [p, setP] = useState({ name: user.name, email: user.email }), [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' })
  const [pOk, setPOk] = useState(''), [pErr, setPErr] = useState(''), [wOk, setWOk] = useState(''), [wErr, setWErr] = useState('')
  const saveProfile = async e => { e.preventDefault(); setPErr(''); setPOk(''); try { const r = await api('/auth/profile', { method: 'PATCH', body: p }); setPOk('Profile updated. Refresh to see it in the header.'); setP({ name: r.data.user.name, email: r.data.user.email }) } catch (x) { setPErr(x.message) } }
  const savePw = async e => { e.preventDefault(); setWErr(''); setWOk('')
    if (pw.newPassword !== pw.confirm) return setWErr('New password and confirmation do not match.')
    try { await api('/auth/change-password', { method: 'POST', body: { currentPassword: pw.currentPassword, newPassword: pw.newPassword } }); setWOk('Password changed.'); setPw({ currentPassword: '', newPassword: '', confirm: '' }) } catch (x) { setWErr(x.message) } }
  return <div className="plans-grid" style={{ gridTemplateColumns: 'repeat(2,1fr)' }}>
    <section className="panel"><div className="panel-heading"><div><h3>My profile</h3><p>Role: {user.role}</p></div></div>
      <form onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 18 }}>
        <label className="field-label">Name<input className="plain-input" required value={p.name} onChange={e => setP({ ...p, name: e.target.value })} /></label>
        <label className="field-label">Email<input className="plain-input" type="email" required value={p.email} onChange={e => setP({ ...p, email: e.target.value })} /></label>
        <OkBox msg={pOk} /><ErrorBox msg={pErr} /><button className="primary-button" style={{ alignSelf: 'flex-start' }}>Save profile</button></form></section>
    <section className="panel"><div className="panel-heading"><div><h3>Change password</h3><p>At least 10 characters.</p></div></div>
      <form onSubmit={savePw} style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 18 }}>
        <label className="field-label">Current password<input className="plain-input" type="password" autoComplete="current-password" required value={pw.currentPassword} onChange={e => setPw({ ...pw, currentPassword: e.target.value })} /></label>
        <label className="field-label">New password<input className="plain-input" type="password" autoComplete="new-password" required minLength={10} value={pw.newPassword} onChange={e => setPw({ ...pw, newPassword: e.target.value })} /></label>
        <label className="field-label">Confirm new password<input className="plain-input" type="password" autoComplete="new-password" required value={pw.confirm} onChange={e => setPw({ ...pw, confirm: e.target.value })} /></label>
        <OkBox msg={wOk} /><ErrorBox msg={wErr} /><button className="primary-button" style={{ alignSelf: 'flex-start' }}>Change password</button></form></section>
  </div>
}
