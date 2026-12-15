import { NavLink } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useTenant } from '../common/ui'
import { LayoutDashboard, School, CreditCard, Layers, Settings, Users, GraduationCap, CalendarCheck, BookOpen, Bus, Wallet, Package, MessageCircle, Bell, FileBarChart, ChevronDown, ChevronLeft, X, ShieldCheck, Lock, PenLine, Award, Sparkles, Palette } from 'lucide-react'

const superItems = [
  { label:'Overview', items:[['Dashboard', '/super-admin/dashboard', LayoutDashboard]] },
  { label:'SaaS management', items:[['Schools', '/super-admin/schools', School],['Subscriptions', '/super-admin/subscriptions', CreditCard],['Subscription plans', '/super-admin/plans', Layers],['Module access', '/super-admin/modules', ShieldCheck]] },
  { label:'Administration', items:[['Admin users', '/super-admin/admins', Users],['User roles', '/super-admin/roles', ShieldCheck],['Reports & analytics', '/super-admin/reports', FileBarChart]] },
]
const schoolItems = [
  {label:'Overview',items:[['Dashboard','/school/dashboard',LayoutDashboard]]},
  {label:'People',items:[['Students','/school/students',GraduationCap],['Teachers','/school/teachers',Users],['Parents','/school/parents',Users],['Admissions','/school/admissions',School]]},
  {label:'Academics',items:[['Academic years','/school/academic-years',CalendarCheck],['Classes & boards','/school/classes',BookOpen],['Subjects','/school/subjects',BookOpen],['Homework','/school/homework',BookOpen],['Student attendance','/school/attendance',CalendarCheck],['Staff attendance','/school/staff-attendance',CalendarCheck],['Daily activities','/school/daily-activities',BookOpen],['Leave','/school/leaves',CalendarCheck],['Examinations','/school/examinations'.replace('examinations','exams'),BookOpen],['Marks entry','/school/marks',PenLine],['Results & report cards','/school/results',Award],['AI question papers','/school/question-papers',Sparkles],['Timetable','/school/timetable',CalendarCheck]]},
  {label:'Operations',items:[['Fee structures','/school/fee-structures',Wallet],['Fee invoices','/school/fee-invoices',Wallet],['Transport','/school/transport',Bus],['Payroll','/school/payroll',Wallet],['Inventory','/school/inventory',Package],['Notifications','/school/notifications',Bell],['Meetings','/school/meetings',MessageCircle]]},
  {label:'Administration',items:[['Branches','/school/branches',School],['User accounts','/school/accounts',Users],['User roles','/school/roles',ShieldCheck],['Report card design','/school/report-card-design',Palette],['Reports & analytics','/school/reports',FileBarChart]]},
  {label:'School life',items:[['Events & gallery','/school/events',Package],['Certificates','/school/certificates',FileBarChart],['Portfolio','/school/portfolio',GraduationCap]]}
]
const MODULE_OF = { attendance:'STUDENT_ATTENDANCE', 'staff-attendance':'STAFF_ATTENDANCE', students:'STUDENTS', teachers:'TEACHERS', parents:'PARENTS', admissions:'ADMISSIONS', 'academic-years':'ACADEMIC_YEAR', classes:'CLASSES', homework:'HOMEWORK', 'daily-activities':'DAILY_ACTIVITIES', leaves:'LEAVE', exams:'EXAMS', timetable:'TIMETABLE', 'fee-structures':'FEES', 'fee-invoices':'FEES', transport:'TRANSPORT', payroll:'PAYROLL', inventory:'INVENTORY', notifications:'NOTIFICATIONS', meetings:'MEETINGS', events:'EVENTS', certificates:'CERTIFICATES', portfolio:'PORTFOLIO', subjects:'STUDENTS', branches:'MULTI_BRANCH', reports:'REPORTS', marks:'MARKS', results:'EXAMS', 'question-papers':'QUESTION_PAPERS', 'report-card-design':'EXAMS' }
export default function Sidebar({ portal }) {
  const [collapsed,setCollapsed] = useState(false)
  const tenant = useTenant(); const mods = portal==='school' ? tenant?.modules : null
  const { user } = useAuth(); const isAdmin = user?.role === 'SCHOOL_ADMIN'
  const ADMIN_ONLY = ['branches','accounts','roles','reports','report-card-design']   // never shown to teachers
  const groups = portal === 'super-admin' ? superItems
    : schoolItems.map(g=>({...g,items:g.items.filter(([,to])=>{
        const slug = to.split('/').pop(); const m = MODULE_OF[slug]
        if (!isAdmin && ADMIN_ONLY.includes(slug)) return false
        if (m && !(mods && mods.includes(m))) return false
        if (m && isAdmin) { const p = tenant?.permissions?.[m]; if (p && !p.includes('view')) return false }   // school admin: only modules the Super Admin left on
        return true })})).filter(g=>g.items.length)
  // Teachers see every module of the school's plan; the ones without View are shown locked (set by the School Admin).
  const locked = to => { if (portal!=='school' || isAdmin) return false; const m = MODULE_OF[to.split('/').pop()]; const p = m && tenant?.permissions?.[m]; return !!p && !p.includes('view') }
  return <aside className={`sidebar ${collapsed?'sidebar-collapsed':''}`}>
    <div className="brand-row"><div className="brand-mark"><GraduationCap size={21}/></div>{!collapsed && <div><div className="brand-name">School Management</div><div className="brand-caption">EDUCATION</div></div>}</div>
    <div className="portal-chip">{portal==='super-admin'?'SUPER ADMIN PORTAL':'SCHOOL PORTAL'}</div>
    <nav className="side-nav">
      {groups.map(group=><div className="nav-group" key={group.label}>
        {!collapsed && <div className="nav-label">{group.label}</div>}
        {group.items.map(([label,to,Icon])=>locked(to)
          ? <div key={to} className="nav-link nav-locked" title={`${label}: no access. Ask your School Admin to give you access.`} aria-disabled="true"><Icon size={18}/>{!collapsed&&<><span>{label}</span><Lock size={13} style={{marginLeft:'auto'}}/></>}</div>
          : <NavLink key={to} to={to} title={collapsed?label:undefined} className={({isActive})=>`nav-link ${isActive?'active':''}`}><Icon size={18}/>{!collapsed&&<span>{label}</span>}</NavLink>)}
      </div>)}
    </nav>
    {/* {!collapsed && <div className="sidebar-help"><div className="help-icon"><BookOpen size={17}/></div><strong>Need a hand?</strong><p>Visit the help centre for setup guides and tips.</p><button>Open help centre ↗</button></div>} */}
    <button className="collapse-btn" onClick={()=>setCollapsed(!collapsed)} aria-label="Toggle sidebar">{collapsed?<ChevronDown size={17}/>:<ChevronLeft size={17}/>}</button>
    <NavLink to={`/${portal}/settings`} className="sidebar-bottom" style={{textDecoration:'none'}}><Settings size={17}/>{!collapsed&&<span>Settings</span>}</NavLink>
  </aside>
}
