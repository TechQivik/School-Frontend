import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GraduationCap, Eye, EyeOff, ShieldCheck, ArrowRight, Building2, Users } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

export default function Login({ portal }) {
  const isSuper = portal === 'super-admin', isTeacher = portal === 'teacher', isParent = portal === 'parent'
  const [email,setEmail] = useState('')
  const [password,setPassword] = useState('')
  const [schoolName,setSchoolName] = useState('Green Valley Public School')
  const [show,setShow] = useState(false)
  const [error,setError] = useState('')
  const { login } = useAuth()
  const navigate = useNavigate()
  const submit = async e => {
    e.preventDefault()
    if (!email.trim() || !password.trim()) { setError('Please enter your email and password.'); return }
    try { setError(''); await login(portal, email, password); navigate(isSuper ? '/super-admin/dashboard' : isParent ? '/parent/chat' : '/school/dashboard') }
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
      <div className="eyebrow">{isSuper?'PLATFORM CONTROL':isTeacher?'TEACHER LOGIN':isParent?'PARENT LOGIN':'SCHOOL WORKSPACE'}</div>
      <h2>{isSuper?'Welcome back':isTeacher?'Welcome, teacher':isParent?'Welcome, parent':'Welcome to your school'}</h2>
      <p className="login-subtitle">{isSuper?'Sign in to manage schools, plans and subscriptions.':isTeacher?'Sign in with the email and password your school gave you.':isParent?'Sign in with the parent account linked to your child.':'Sign in to manage your school operations.'}</p>
      <form onSubmit={submit}>
        <label className="field-label">Email address<div className="field-wrap"><span className="field-at">@</span><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" /></div></label>
        <label className="field-label">Password<div className="field-wrap"><span className="field-lock">••</span><input type={show?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password"/><button type="button" className="reveal-btn" onClick={()=>setShow(!show)}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>
        {error&&<div className="form-error">{error}</div>}
        <div className="form-meta"><label className="remember"><input type="checkbox" defaultChecked/> Remember me</label><a href="#forgot" onClick={e=>e.preventDefault()}>Forgot password?</a></div>
        <button className="primary-button login-submit" type="submit">Sign in <ArrowRight size={17}/></button>
      </form>
      <div className="login-switch">Other logins: {({ 'super-admin': [['School login','/school/login'],['Teacher login','/teacher/login'],['Parent login','/parent/login']], school: [['Super Admin login','/super-admin/login'],['Teacher login','/teacher/login'],['Parent login','/parent/login']], teacher: [['School login','/school/login'],['Parent login','/parent/login'],['Super Admin login','/super-admin/login']], parent: [['School Admin login','/school/login'],['Teacher login','/teacher/login']] })[portal].map(([t,h],i)=><span key={h}>{i?' · ':''}<a href={h}>{t}</a></span>)}</div>
    </div><div className="login-security"><ShieldCheck size={15}/> Your school management is protected with role-based access</div></div>
  </div>
}
