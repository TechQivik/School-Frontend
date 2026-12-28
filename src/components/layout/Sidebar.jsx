
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { humanize, useTenant } from '../common/ui'
import { isSchoolAdminRole } from '../../utils/roles'
import {
  LayoutDashboard, School, CreditCard, Layers, Settings, Users, CircleDollarSign,
  GraduationCap, CalendarCheck, BookOpen, Bus, MapPin, Wallet, Package, Clock3, ClipboardCheck, LogIn, Wrench,
  MessageCircle, Bell, FileBarChart, ChevronDown, ChevronLeft, Truck, Fuel, IdCard,
  ShieldCheck, Lock, PenLine, Award, Sparkles, Palette, Globe, FileText, LayoutTemplate, Menu as MenuIcon, Image as ImageIcon, Inbox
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
      ['Module access', '/super-admin/modules', ShieldCheck],
      ['School websites', '/super-admin/websites', Globe]
    ]
  },
  {
    label: 'Administration',
    items: [
      ['Admin users', '/super-admin/admins', Users],
      ['User roles', '/super-admin/roles', ShieldCheck],
      ['Reports & analytics', '/super-admin/reports', FileBarChart],
      ['Income & expenses', '/super-admin/finance', CircleDollarSign]
    ]
  }
]

// Website workspace (ERP / Website switch in the header)
const websiteItems = [
  { label: 'Website', items: [['Website home', '/school/website', Globe], ['Pages', '/school/website/pages', FileText], ['Templates', '/school/website/templates', LayoutTemplate], ['Design & settings', '/school/website/design', Palette]] },
  { label: 'Content', items: [['Menus', '/school/website/menus', MenuIcon], ['Media library', '/school/website/media', ImageIcon], ['Enquiries', '/school/website/enquiries', Inbox]] },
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
      ['Promote students', '/school/promotions', GraduationCap],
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
      ['Student leave requests', '/school/student-leave-requests', CalendarCheck],
      ['Staff leave requests', '/school/staff-leave-requests', CalendarCheck],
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
      ['Online payments', '/school/online-payments', Wallet],
      ['Transport', '/school/transport', Bus],
      ['Live buses', '/school/live-buses', MapPin],
      ['Student locations', '/school/student-locations', MapPin],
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
    // Transport Logistics add-on (module LOGISTICS – the Super Admin enables it per school)
    label: 'Transport Logistics',
    items: [
      ['Logistics dashboard', '/school/logistics', Truck],
      ['Vehicles', '/school/vehicles', Bus],
      ['Drivers & attendants', '/school/transport-staff', Users],
      ['Fuel log', '/school/fuel-log', Fuel],
      ['Vehicle maintenance', '/school/vehicle-maintenance', Wrench],
      ['Transport expenses', '/school/transport-expenses', Wallet],
      ['Special trips', '/school/special-trips', CalendarCheck],
      ['Boarding cards', '/school/boarding-cards', IdCard]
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
      ['ID cards & hall tickets', '/school/id-cards', ClipboardCheck],
      ['UDISE+, privacy & WhatsApp', '/school/features', ShieldCheck],
      ['Reports & analytics', '/school/reports', FileBarChart],
      ['Plan & billing', '/school/billing', Wallet]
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
  promotions: 'STUDENTS',
  teachers: 'TEACHERS',
  parents: 'PARENTS',
  admissions: 'ADMISSIONS',
  'academic-years': 'ACADEMIC_YEAR',
  classes: 'CLASSES',
  groups: 'STUDENTS',
  homework: 'HOMEWORK',
  'daily-activities': 'DAILY_ACTIVITIES',
  leaves: 'LEAVE',
  'student-leave-requests': 'LEAVE',
  'staff-leave-requests': 'LEAVE',
  exams: 'EXAMS',
  timetable: 'TIMETABLE',
  'fee-structures': 'FEES',
  'fee-invoices': 'FEES',
  'online-payments': 'FEES',
  transport: 'TRANSPORT',
  'live-buses': 'TRANSPORT',
  logistics: 'LOGISTICS',
  vehicles: 'LOGISTICS',
  'transport-staff': 'LOGISTICS',
  'fuel-log': 'LOGISTICS',
  'vehicle-maintenance': 'LOGISTICS',
  'transport-expenses': 'LOGISTICS',
  'special-trips': 'LOGISTICS',
  'boarding-cards': 'LOGISTICS',
  'student-locations': 'TRANSPORT',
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
// Plan modules that have their own built-in page (instead of an empty "custom module" screen).
const BUILT_IN_LINKS = {
  ONLINE_ADMISSION: ['Online admission', '/school/features?tab=admission'],
  AI_ASSISTANT: ['AI assistant', '/school/ai'],
  ONLINE_PAYMENT: ['Online payment (fee invoices)', '/school/fee-invoices'],
  GROUP_MASTER: ['Group master', '/school/groups'],
  groupmaster: ['Group master', '/school/groups'],
}
// Plan switches that work inside other screens and have no page of their own.
const HIDDEN_PLAN_MODULES = new Set(['WEBSITE', 'NOTIFICATIONS'])
const MENU_REQUIRES_VIEW = {
  attendance: ['STUDENTS'],
  promotions: ['EXAMS'],
}
const canViewMenu = (tenant, module, slug) => tenant?.permissions?.[module]?.includes('view')
  && (MENU_REQUIRES_VIEW[slug] || []).every(required => tenant?.modules?.includes(required) && tenant?.permissions?.[required]?.includes('view'))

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

// Transport Manager: Transport and Transport Logistics only. Teachers: only the Logistics page (student transport lists).
function menuForRole(role, slug, module) {
  const r = role?.role || role
  if (r === 'TRANSPORT_MANAGER') return ['TRANSPORT', 'LOGISTICS'].includes(module)
  if (r === 'TEACHER' && module === 'LOGISTICS') return slug === 'logistics'
  return true
}

export function getQuickSearchItems(portal, role, tenant) {
  const isAdmin = isSchoolAdminRole(role)
  if (portal === 'super-admin') {
    return superItems.flatMap(group => group.items.map(([label, path]) => ({ label, path, group: group.label })))
  }
  if (portal === 'parent') return parentItems.flatMap(group => group.items.map(([label, path]) => ({ label, path, group: group.label })))
  const modules = new Set(tenant?.modules || [])
  const baseItems = schoolItems.flatMap(group => group.items.flatMap(([label, path]) => {
    const slug = path.split('/').pop()
    const module = MODULE_OF[slug]
    if (!isAdmin && ['branches', 'accounts', 'roles', 'reports', 'report-card-design', 'promotions', 'features', 'id-cards', 'billing', 'online-payments'].includes(slug)) return []
    if (slug === 'student-leave-requests' && role !== 'TEACHER') return []
    if (slug === 'staff-leave-requests' && !isAdmin) return []
    if (slug === 'promotions' && !tenant?.permissions?.[module]?.includes('edit')) return []
    if (role === 'STUDENT' && slug === 'leaves') return []
    if (!menuForRole(role, slug, module)) return []
    if (module && !modules.has(module)) return []
    if (module && !canViewMenu(tenant, module, slug)) return []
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
    .filter(key => !HIDDEN_PLAN_MODULES.has(key))
    .map(key => {
      const label = tenant?.moduleLabels?.[key] || humanize(key)
      const link = BUILT_IN_LINKS[key] || BUILT_IN_LINKS[normalizeMenuLabel(label)]
      return { label: link?.[0] || label, path: link?.[1] || `/school/modules/${encodeURIComponent(key)}`, group: 'Additional modules' }
    })
  return [...baseItems, ...screenItems, ...customItems]
}

export default function Sidebar({ portal, collapsed, onToggle }) {

  const tenant = useTenant()
  const mods = portal === 'school' ? tenant?.modules : null
  const location = useLocation()
  const websiteMode = portal === 'school' && location.pathname.startsWith('/school/website')

  const { user } = useAuth()
  const isAdmin = isSchoolAdminRole(user)

  // These modules are visible only to School Admin
  const ADMIN_ONLY = [
    'billing',
    'online-payments',
    'branches',
    'accounts',
    'roles',
    'reports',
    'report-card-design',
    'promotions',
    'features',
    'id-cards'
  ]

  const knownModuleKeys = new Set(Object.values(MODULE_OF))
  const customItems = (mods || []).filter(key => !knownModuleKeys.has(key) && !(tenant?.moduleScreens?.[key] || []).length && !HIDDEN_PLAN_MODULES.has(key)).map(key => {
    const label = tenant?.moduleLabels?.[key] || humanize(key)
    const link = BUILT_IN_LINKS[key] || BUILT_IN_LINKS[normalizeMenuLabel(label)]
    return [link?.[0] || label, link?.[1] || `/school/modules/${encodeURIComponent(key)}`, Package, key]
  })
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
    : websiteMode
      ? websiteItems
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
          if (slug === 'student-leave-requests' && user?.role !== 'TEACHER') {
            return false
          }
          if (slug === 'staff-leave-requests' && !isAdmin) {
            return false
          }
          if (slug === 'promotions' && !tenant?.permissions?.[module]?.includes('edit')) {
            return false
          }
          if (user?.role === 'STUDENT' && slug === 'leaves') {
            return false
          }
          if (!menuForRole(user?.role, slug, module)) {
            return false
          }

          // Show only modules included in school's plan
          if (module && !(mods && mods.includes(module))) {
            return false
          }

          // Hide modules without View permission. Never show locked placeholders.
          if (module && !canViewMenu(tenant, module, slug)) {
            return false
          }

          return true
        })
      })).filter(group => group.items.length)


  return (
    <aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''}`}>

      <div className="brand-row">
        <div className="brand-mark logo">
          <img
            src={tenant?.logoUrl || '/logo.png'}
            alt={tenant?.schoolName || 'School'}
            style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'contain', background: '#fff', padding: 3 }}
          />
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
              return (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/school/website'}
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
        onClick={onToggle}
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
