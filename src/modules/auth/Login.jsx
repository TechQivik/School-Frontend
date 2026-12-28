import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, ShieldCheck, ArrowRight, Building2, Users } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../api/client'

export default function Login({ portal }) {
  const isSuper = portal === 'super-admin', isTeacher = portal === 'teacher', isParent = portal === 'parent'
  const isPrincipal = portal === 'principal', isCorrespondent = portal === 'correspondent'
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  const [schoolName,setSchoolName] = useState('Green Valley Public School')
  const [show,setShow] = useState(false)
  const [error,setError] = useState('')
  const { login } = useAuth()
  // Forgot password: e-mails a reset link (when the server has an e-mail service) and tells the school office
  const [forgot, setForgot] = useState(null)
  const sendReset = async e => {
    e.preventDefault()
    setForgot(f => ({ ...f, busy: true, err: '' }))
    try { const r = await api('/auth/forgot-password', { method: 'POST', body: { email: forgot.email } }); setForgot(f => ({ ...f, busy: false, done: r.message })) }
    catch (x) { setForgot(f => ({ ...f, busy: false, err: x.message })) }
  }
  const navigate = useNavigate()
  const submit = async e => {
    e.preventDefault()
    if (!email.trim() || !password.trim()) { setError('Please enter your email and password.'); return }
    try { setError(''); const u = await login(portal, email, password); navigate(isSuper ? '/super-admin/dashboard' : isParent ? '/parent/chat' : u?.subscriptionExpired ? '/school/billing' : u?.role === 'TRANSPORT_MANAGER' ? '/school/logistics' : '/school/dashboard') }
    catch (err) { setError(err.message) }
  }
  return <div className="login-page">
    <div className="login-left">
      <div className="login-brand"><div className="brand-mark logo"><img src="/logo.png" alt="TQ" /></div><span>TQ School Management</span></div>
      <div className="login-promo">
        {/* <div className="promo-pill"><span/> ONE PLATFORM. EVERY SCHOOL.</div> */}
        <h1>Make school<br/><em>management</em><br/>feel effortless.</h1><p>Bring your school community, daily operations and academic journey together in one beautifully simple workspace.</p>
        <div className="promo-stats">
          {/* <div><strong>All in one</strong><span>Connected school tools</span></div>
          <div><strong>Built to grow</strong><span>One school or many</span></div> */}
        </div>
      </div>
      <div className="login-footer">© 2026 SchoolManagement Technologies <span>•</span> Secure school management</div>
    </div>
    <div className="login-right"><div className="login-card">
      <div className="login-card-icon">{isSuper?<ShieldCheck size={22}/>:isTeacher||isParent?<Users size={22}/>:<Building2 size={22}/>}</div>
      <div className="eyebrow">{isSuper?'PLATFORM CONTROL':isTeacher?'STAFF LOGIN':isParent?'PARENT LOGIN':isPrincipal?'PRINCIPAL LOGIN':isCorrespondent?'CORRESPONDENT LOGIN':'SCHOOL WORKSPACE'}</div>
      <h2>{isSuper?'Welcome back':isTeacher?'Welcome to the staff portal':isParent?'Welcome, parent':isPrincipal?'Welcome, Principal':isCorrespondent?'Welcome, Correspondent':'Welcome to your school'}</h2>
      <p className="login-subtitle">{isSuper?'Sign in to manage schools, plans and subscriptions.':isTeacher?'Sign in with the email and password your school gave you.':isParent?'Sign in with the parent account linked to your child.':isPrincipal||isCorrespondent?'Sign in with the account created for you by your school.':'Sign in to manage your school operations.'}</p>
      <form onSubmit={submit}>
        <label className="field-label">Email address<div className="field-wrap"><span className="field-at">@</span><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" /></div></label>
        <label className="field-label">Password<div className="field-wrap"><span className="field-lock">••</span><input type={show?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password"/><button type="button" className="reveal-btn" onClick={()=>setShow(!show)}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>
        {error&&<div className="form-error">{error}</div>}
        <div className="form-meta"><label className="remember"><input type="checkbox" defaultChecked/> Remember me</label><a href="#forgot" onClick={e=>{ e.preventDefault(); setForgot({ email, busy: false, err: '', done: '' }) }}>Forgot password?</a></div>
        <button className="primary-button login-submit" type="submit">Sign in <ArrowRight size={17}/></button>
      </form>
      {forgot && <div className="forgot-box" role="dialog" aria-label="Forgot password">
        <strong>Reset your password</strong>
        {forgot.done ? <><p>{forgot.done}</p><button type="button" className="secondary-button" onClick={() => setForgot(null)}>Back to sign in</button></>
          : <form onSubmit={sendReset}>
            <p>Enter the e-mail you sign in with.</p>
            <div className="field-wrap"><span className="field-at">@</span><input type="email" required autoFocus value={forgot.email} onChange={e => setForgot(f => ({ ...f, email: e.target.value }))} placeholder="you@company.com" /></div>
            {forgot.err && <div className="form-error">{forgot.err}</div>}
            <div className="forgot-actions"><button type="button" className="secondary-button" onClick={() => setForgot(null)}>Cancel</button><button className="primary-button" disabled={forgot.busy}>{forgot.busy ? 'Sending…' : 'Send reset link'}</button></div>
          </form>}
      </div>}
      <div className="login-switch">Other logins: {({
        'super-admin': [['School login', '/school/login'], ['Staff login', '/teacher/login'], ['Principal login', '/principal/login'], ['Correspondent login', '/correspondent/login']],
        school: [['Staff login', '/teacher/login'], ['Principal login', '/principal/login'], ['Correspondent login', '/correspondent/login']],
        teacher: [['School login', '/school/login'], ['Principal login', '/principal/login'], ['Correspondent login', '/correspondent/login']],
        principal: [['School login', '/school/login'], ['Staff login', '/teacher/login'], ['Correspondent login', '/correspondent/login']],
        correspondent: [['School login', '/school/login'], ['Staff login', '/teacher/login'], ['Principal login', '/principal/login']],
      })[portal].map(([t,h],i)=><span key={h}>{i?' · ':''}<a href={h}>{t}</a></span>)}</div>
    </div><div className="login-security"><ShieldCheck size={15}/> Your school management is protected with role-based access</div></div>
  </div>
}
