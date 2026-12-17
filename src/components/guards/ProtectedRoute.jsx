import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
export default function ProtectedRoute({ allowedRole, children }) {
  const { user, loading } = useAuth()
  if (loading) return null
  const isSuper = allowedRole === 'SUPER_ADMIN'
  const last = (() => { try { return localStorage.getItem('loginPortal') } catch { return null } })()
  if (!user) return <Navigate to={isSuper ? '/super-admin/login' : last === 'teacher' ? '/teacher/login' : '/school/login'} replace />
  if ((user.role === 'SUPER_ADMIN') !== isSuper) return <Navigate to={user.role === 'SUPER_ADMIN' ? '/super-admin/dashboard' : '/school/dashboard'} replace />
  return children ?? <Outlet />
}
