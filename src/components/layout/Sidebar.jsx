
import { NavLink } from 'react-router-dom'
import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { humanize, useTenant } from '../common/ui'
import {
  LayoutDashboard, School, CreditCard, Layers, Settings, Users,
  GraduationCap, CalendarCheck, BookOpen, Bus, Wallet, Package, Clock3, ClipboardCheck, LogIn, Wrench,
  MessageCircle, Bell, FileBarChart, ChevronDown, ChevronLeft,
  ShieldCheck, Lock, PenLine, Award, Sparkles, Palette
} from 'lucide-react'

const superItems = [
  {
    label: 'Overview',
    items: [['Dashboard', '/super-admin/dashboard', LayoutDashboard]]
  },
  {
    label: 'SaaS management',
    items: [
      ['Subscription plan', '/super-admin/plans', Layers],
      ['School', '/super-admin/schools', School],
      ['Subscription', '/super-admin/subscriptions', CreditCard],
      ['Module access', '/super-admin/modules', ShieldCheck]
    ]
  },
  {
    label: 'Administration',
    items: [
      ['Admin users', '/super-admin/admins', Users],
      ['User roles', '/super-admin/roles', ShieldCheck],
      ['Reports & analytics', '/super-admin/reports', FileBarChart]
    ]
  }
]

const schoolItems = [
  {
    label: 'Overview',
    items: [
      ['Dashboard', '/school/dashboard', LayoutDashboard]
    ]
  },
  {
    label: 'People',
    items: [
      ['Students', '/school/students', GraduationCap],
      ['Staff', '/school/teachers', Users],
      ['Parents', '/school/parents', Users],
      ['Admissions', '/school/admissions', School],
      ['Staff attendance', '/school/staff-attendance', CalendarCheck]
    ]
  },
  {
    label: 'Academics',
    items: [
      ['Academic years', '/school/academic-years', CalendarCheck],
      ['Classes & boards', '/school/classes', BookOpen],
      ['Group master', '/school/groups', BookOpen],
      ['Subjects', '/school/subjects', BookOpen],
      ['Homework', '/school/homework', BookOpen],
      ['Student attendance', '/school/attendance', CalendarCheck],
      ['Daily activities', '/school/daily-activities', BookOpen],
      ['Leave', '/school/leaves', CalendarCheck],
      ['Examinations', '/school/exams', BookOpen],
      ['Marks entry', '/school/marks', PenLine],
      ['Results & report cards', '/school/results', Award],
      ['AI question papers', '/school/question-papers', Sparkles],
      ['Timetable', '/school/timetable', CalendarCheck]
    ]
  },
  {
    label: 'Operations',
    items: [
      ['Fee structures', '/school/fee-structures', Wallet],
      ['Fee invoices', '/school/fee-invoices', Wallet],
      ['Transport', '/school/transport', Bus],
      ['Payroll', '/school/payroll', Wallet],
      ['Inventory', '/school/inventory', Package],
      ['Extra sessions', '/school/extra-sessions', Clock3],
      ['Visitor management', '/school/visitors', LogIn],
      ['Gate passes', '/school/gate-passes', ClipboardCheck],
      ['School maintenance', '/school/maintenance', Wrench],
      ['Notifications', '/school/notifications', Bell],
      ['Meetings', '/school/meetings', MessageCircle]
    ]
  },
  {
    label: 'Communication',
    items: [['Parent & school chat', '/school/chat', MessageCircle]]
  },
  {
    label: 'Administration',
    items: [
      ['Branches', '/school/branches', School],
      ['User accounts', '/school/accounts', Users],
      ['User roles', '/school/roles', ShieldCheck],
      ['Report card design', '/school/report-card-design', Palette],
      ['Reports & analytics', '/school/reports', FileBarChart]
    ]
  },
  {
    label: 'School life',
    items: [
      ['Events & gallery', '/school/events', Package],
      ['Certificates', '/school/certificates', FileBarChart],
      ['Portfolio', '/school/portfolio', GraduationCap],
      ['Extra curricular', '/school/extra-curricular', GraduationCap],
      ['Feedback', '/school/feedback', MessageCircle]
    ]
  }
]

const parentItems = [
  { label: 'Communication', items: [['Chat with school', '/parent/chat', MessageCircle, 'CHAT']] }
]

const MODULE_OF = {
  attendance: 'STUDENT_ATTENDANCE',
  'staff-attendance': 'STAFF_ATTENDANCE',
  students: 'STUDENTS',
  teachers: 'TEACHERS',
  parents: 'PARENTS',
  admissions: 'ADMISSIONS',
  'academic-years': 'ACADEMIC_YEAR',
  classes: 'STUDENTS',
  groups: 'STUDENTS',
  homework: 'HOMEWORK',
  'daily-activities': 'DAILY_ACTIVITIES',
  leaves: 'LEAVE',
  exams: 'EXAMS',
  timetable: 'TIMETABLE',
  'fee-structures': 'FEES',
  'fee-invoices': 'FEES',
  transport: 'TRANSPORT',
  payroll: 'PAYROLL',
  inventory: 'INVENTORY',
  notifications: 'NOTIFICATIONS',
  meetings: 'MEETINGS',
  events: 'EVENTS',
  certificates: 'CERTIFICATES',
  portfolio: 'PORTFOLIO',
  'extra-curricular': 'EXTRA_CURRICULAR',
  'extra-sessions': 'EXTRA_SESSIONS',
  visitors: 'VISITORS',
  'gate-passes': 'GATE_PASSES',
  maintenance: 'MAINTENANCE',
  subjects: 'STUDENTS',
  'extra-curricular': 'EXTRA_CURRICULAR',
  branches: 'MULTI_BRANCH',
  reports: 'REPORTS',
  chat: 'CHAT',
  feedback: 'FEEDBACK',
  marks: 'MARKS',
  results: 'EXAMS',
  'question-papers': 'QUESTION_PAPERS',
  'report-card-design': 'EXAMS',

}

const normalizeMenuLabel = value => {
  const normalized = String(value || '').trim().toLocaleLowerCase().replace(/[^a-z0-9]/g, '')
  return normalized.endsWith('ies') ? `${normalized.slice(0, -3)}y`
    : normalized.endsWith('s') && !normalized.endsWith('ss') ? normalized.slice(0, -1) : normalized
}
const getUniqueModuleScreens = (moduleKey, screens = []) => {
  const builtInNames = new Set(schoolItems.flatMap(group => group.items
    .filter(([, path]) => MODULE_OF[path.split('/').pop()] === moduleKey)
    .map(([label]) => normalizeMenuLabel(label))))
  const seenKeys = new Set(), seenNames = new Set()
  return screens.filter(screen => {
    const key = String(screen.key || '').toLocaleUpperCase()
    const name = normalizeMenuLabel(screen.name)
    if (!screen.isActive || !key || !name || builtInNames.has(name) || seenKeys.has(key) || seenNames.has(name)) return false
    seenKeys.add(key)
    seenNames.add(name)
    return true
  })
}

export function getQuickSearchItems(portal, role, tenant) {
  const isAdmin = role === 'SCHOOL_ADMIN'
  if (portal === 'super-admin') {
    return superItems.flatMap(group => group.items.map(([label, path]) => ({ label, path, group: group.label })))
  }
  if (portal === 'parent') return parentItems.flatMap(group => group.items.map(([label, path]) => ({ label, path, group: group.label })))
  const modules = new Set(tenant?.modules || [])
  const baseItems = schoolItems.flatMap(group => group.items.flatMap(([label, path]) => {
    const slug = path.split('/').pop()
    const module = MODULE_OF[slug]
    if (!isAdmin && ['branches', 'accounts', 'roles', 'reports', 'report-card-design'].includes(slug)) return []
    if (role === 'STUDENT' && slug === 'leaves') return []
    if (module && !modules.has(module)) return []
    if (module && !tenant?.permissions?.[module]?.includes('view')) return []
    return [{ label, path, group: group.label, searchText: tenant?.moduleLabels?.[module] || '' }]
  }))
  const screenItems = [...modules].flatMap(moduleKey => getUniqueModuleScreens(moduleKey, tenant?.moduleScreens?.[moduleKey])
    .filter(screen => tenant?.permissions?.[moduleKey]?.includes('view'))
    .map(screen => ({
      label: `${tenant?.moduleLabels?.[moduleKey] || humanize(moduleKey)} · ${screen.name}`,
      path: `/school/modules/${encodeURIComponent(moduleKey)}/${encodeURIComponent(screen.key)}`,
      group: tenant?.moduleLabels?.[moduleKey] || humanize(moduleKey),
    })))
  const knownModuleKeys = new Set(Object.values(MODULE_OF))
  const customItems = [...modules].filter(key => !knownModuleKeys.has(key) && !(tenant?.moduleScreens?.[key] || []).length)
    .filter(key => tenant?.permissions?.[key]?.includes('view'))
    .map(key => ({ label: tenant?.moduleLabels?.[key] || humanize(key), path: `/school/modules/${encodeURIComponent(key)}`, group: 'Additional modules' }))
  return [...baseItems, ...screenItems, ...customItems]
}

export default function Sidebar({ portal }) {
  const [collapsed, setCollapsed] = useState(false)

  const tenant = useTenant()
  const mods = portal === 'school' ? tenant?.modules : null

  const { user } = useAuth()
  const isAdmin = user?.role === 'SCHOOL_ADMIN'

  // These modules are visible only to School Admin
  const ADMIN_ONLY = [
    'branches',
    'accounts',
    'roles',
    'reports',
    'report-card-design'
  ]

  const knownModuleKeys = new Set(Object.values(MODULE_OF))
  const customItems = (mods || []).filter(key => !knownModuleKeys.has(key) && !(tenant?.moduleScreens?.[key] || []).length).map(key => [
    tenant?.moduleLabels?.[key] || humanize(key),
    `/school/modules/${encodeURIComponent(key)}`,
    Package,
    key
  ])
  const screenGroups = Object.entries(tenant?.moduleScreens || {}).flatMap(([moduleKey, screens]) => {
    const activeScreens = getUniqueModuleScreens(moduleKey, screens)
    return activeScreens.length ? [{
      label: tenant?.moduleLabels?.[moduleKey] || humanize(moduleKey),
      items: activeScreens.map(screen => [screen.name, `/school/modules/${encodeURIComponent(moduleKey)}/${encodeURIComponent(screen.key)}`, Package, moduleKey])
    }] : []
  })
  const schoolNavigation = [
    ...schoolItems,
    ...screenGroups,
    ...(customItems.length ? [{ label: 'Additional modules', items: customItems }] : [])
  ]

  const groups = portal === 'super-admin'
    ? superItems
    : portal === 'parent'
      ? parentItems
    : schoolNavigation.map(group => ({
        ...group,
        items: group.items.filter(([, to, , moduleOverride]) => {
          const slug = to.split('/').pop()
          const module = moduleOverride || MODULE_OF[slug]

          // Hide admin-only modules from teachers
          if (!isAdmin && ADMIN_ONLY.includes(slug)) {
            return false
          }
          if (user?.role === 'STUDENT' && slug === 'leaves') {
            return false
          }

          // Show only modules included in school's plan
          if (module && !(mods && mods.includes(module))) {
            return false
          }

          // School Admin: only modules enabled by Super Admin
          if (module && isAdmin) {
            const permissions = tenant?.permissions?.[module]

            if (permissions && !permissions.includes('view')) {
              return false
            }
          }

          return true
        })
      })).filter(group => group.items.length)

  // Teachers can see plan modules, but modules without View permission
  // will be displayed as locked.
  const locked = (to, moduleOverride) => {
    if (portal !== 'school' || isAdmin) {
      return false
    }

    const slug = to.split('/').pop()
    const module = moduleOverride || MODULE_OF[slug]
    const permissions = module && tenant?.permissions?.[module]

    return !!permissions && !permissions.includes('view')
  }

  return (
    <aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''}`}>

      <div className="brand-row">
        <div className="brand-mark logo">
          <img src={tenant?.logoUrl || '/logo.png'} alt={tenant?.schoolName || 'School'} />
        </div>

        {!collapsed && (
          <div>
            <div className="brand-name">{tenant?.schoolName || 'School Management'}</div>
            <div className="brand-caption">EDUCATION</div>
          </div>
        )}
      </div>

      <div className="portal-chip">
        {portal === 'super-admin'
          ? 'SUPER ADMIN PORTAL'
          : 'SCHOOL PORTAL'}
      </div>

      <nav className="side-nav">

        {groups.map(group => (
          <div className="nav-group" key={group.label}>

            {!collapsed && (
              <div className="nav-label">{group.label}</div>
            )}

            {group.items.map(([label, to, Icon, moduleOverride]) => {
              const slug = to.split('/').pop()
              const module = moduleOverride || MODULE_OF[slug]
              const displayLabel = label
              return locked(to, moduleOverride) ? (
                <div
                  key={to}
                  className="nav-link nav-locked"
                  title={`${displayLabel}: no access. Ask your School Admin to give you access.`}
                  aria-disabled="true"
                >
                  <Icon size={18} />

                  {!collapsed && (
                    <>
                      <span>{displayLabel}</span>
                      <Lock size={13} style={{ marginLeft: 'auto' }} />
                    </>
                  )}
                </div>
              ) : (
                <NavLink
                  key={to}
                  to={to}
                  title={collapsed ? displayLabel : undefined}
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'active' : ''}`
                  }
                >
                  <Icon size={18} />

                  {!collapsed && (
                    <span>{displayLabel}</span>
                  )}
                </NavLink>
              )
            })}

          </div>
        ))}

      </nav>

      {/* Sidebar Help */}
      {/*
      {!collapsed && (
        <div className="sidebar-help">
          <div className="help-icon">
            <BookOpen size={17} />
          </div>
          <strong>Need a hand?</strong>
          <p>Visit the help centre for setup guides and tips.</p>
          <button>Open help centre ↗</button>
        </div>
      )}
      */}

      <button
        className="collapse-btn"
        onClick={() => setCollapsed(!collapsed)}
        aria-label="Toggle sidebar"
      >
        {collapsed
          ? <ChevronDown size={17} />
          : <ChevronLeft size={17} />}
      </button>

      {portal !== 'parent' && <NavLink
        to={`/${portal}/settings`}
        className="sidebar-bottom"
        style={{ textDecoration: 'none' }}
      >
        <Settings size={17} />
        {!collapsed && <span>Settings</span>}
      </NavLink>}

    </aside>
  )
}
