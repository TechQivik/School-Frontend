import { Navigate, Route, Routes } from 'react-router-dom'
import Login from './modules/auth/Login'
import ProtectedRoute from './components/guards/ProtectedRoute'
import MainLayout from './components/layout/MainLayout'
import SuperAdminDashboard from './modules/super-admin/dashboard/SuperAdminDashboard'
import SchoolsPage from './modules/super-admin/schools/SchoolsPage'
import SubscriptionsPage from './modules/super-admin/subscriptions/SubscriptionsPage'
import PlansPage from './modules/super-admin/subscription-plans/PlansPage'
import ModuleManagementPage from './modules/super-admin/module-management/ModuleManagementPage'
import PlaceholderPage from './components/common/PlaceholderPage'
import ModulePage from './modules/school/ModulePage'
import { SCHOOL_MODULES } from './modules/school/moduleConfig'

export default function App() {
  return <Routes>
    <Route path="/" element={<Navigate to="/super-admin/login" replace />} />
    <Route path="/super-admin/login" element={<Login portal="super-admin" />} />
    <Route path="/school/login" element={<Login portal="school" />} />
    <Route element={<ProtectedRoute allowedRole="SUPER_ADMIN"><MainLayout portal="super-admin" /></ProtectedRoute>}>
      <Route path="/super-admin/dashboard" element={<SuperAdminDashboard />} />
      <Route path="/super-admin/schools" element={<SchoolsPage />} />
      <Route path="/super-admin/subscriptions" element={<SubscriptionsPage />} />
      <Route path="/super-admin/plans" element={<PlansPage />} />
      <Route path="/super-admin/modules" element={<ModuleManagementPage />} />
      <Route path="/super-admin/*" element={<PlaceholderPage title="Super Admin workspace" />} />
    </Route>
    <Route element={<ProtectedRoute allowedRole="SCHOOL_ADMIN"><MainLayout portal="school" /></ProtectedRoute>}>
      <Route path="/school/dashboard" element={<PlaceholderPage title="School dashboard" />} />
      {SCHOOL_MODULES.map(m => <Route key={m.key} path={`/school/${m.key}`} element={<ModulePage cfg={m} />} />)}
      <Route path="/school/*" element={<PlaceholderPage title="School workspace" />} />
    </Route>
    <Route path="*" element={<Navigate to="/super-admin/login" replace />} />
  </Routes>
}
