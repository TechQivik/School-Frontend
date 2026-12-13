import { Bell, Search, ChevronDown, LogOut, Menu } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useNavigate } from 'react-router-dom'
export default function Header({ portal }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const signOut = async () => { await logout(); navigate(portal==='super-admin'?'/super-admin/login':user?.role==='TEACHER'?'/teacher/login':'/school/login') }
  return <header className="topbar">
    <div className="mobile-menu"><Menu size={20}/></div>
    <div className="breadcrumb">Workspace <span>/</span> <strong>{portal==='super-admin'?'Super Admin':user?.role==='TEACHER'?'Teacher':'School Admin'}</strong></div>
    <div className="topbar-actions">
      <label className="search-box"><Search size={16}/><input placeholder="Search anything..." /><kbd>⌘ K</kbd></label>
      <button className="icon-button notification-button" aria-label="Notifications"><Bell size={19}/><i/></button>
      <div className="top-divider"/>
      <div className="profile" style={{cursor:'pointer'}} title="Settings" onClick={()=>navigate(`/${portal}/settings`)}><div className="avatar">{(user?.email||'SA').slice(0,2).toUpperCase()}</div><div className="profile-copy"><strong>{portal==='super-admin'?'Super Admin':user?.role==='TEACHER'?(user?.name||'Teacher'):'School Admin'}</strong><span>{user?.email||'admin@schoolflow.app'}</span></div><button className="icon-button" onClick={signOut} title="Sign out"><LogOut size={17}/></button></div>
    </div>
  </header>
}
