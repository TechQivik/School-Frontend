import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { api } from '../../api/client'

// Opened from the "Reset your password" e-mail: /reset-password?token=…
export default function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [password, setPassword] = useState(''), [again, setAgain] = useState('')
  const [err, setErr] = useState(''), [done, setDone] = useState(''), [busy, setBusy] = useState(false)
  const submit = async e => {
    e.preventDefault(); setErr('')
    if (password.length < 10) return setErr('Password must be at least 10 characters.')
    if (password !== again) return setErr('The two passwords do not match.')
    setBusy(true)
    try { const r = await api('/auth/reset-password', { method: 'POST', body: { token, password } }); setDone(r.message) }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return <div className="login-page reset-page"><div className="login-right"><div className="login-card">
    <div className="login-card-icon"><ShieldCheck size={22} /></div>
    <div className="eyebrow">RESET PASSWORD</div>
    <h2>Choose a new password</h2>
    {done ? <><p className="login-subtitle">{done}</p><p className="login-switch">Sign in: <a href="/school/login">School</a> · <a href="/teacher/login">Staff</a> · <a href="/principal/login">Principal</a> · <a href="/correspondent/login">Correspondent</a></p></>
      : !token ? <p className="form-error">This reset link is not complete. Open the link from the e-mail again, or ask for a new one on the sign-in page.</p>
      : <form onSubmit={submit}>
        <label className="field-label">New password<div className="field-wrap"><span className="field-lock">••</span><input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 10 characters" autoComplete="new-password" /></div></label>
        <label className="field-label">Type it again<div className="field-wrap"><span className="field-lock">••</span><input type="password" value={again} onChange={e => setAgain(e.target.value)} autoComplete="new-password" /></div></label>
        {err && <div className="form-error">{err}</div>}
        <button className="primary-button login-submit" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
      </form>}
  </div></div></div>
}
