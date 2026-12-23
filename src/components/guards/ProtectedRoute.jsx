import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
export default function ProtectedRoute({ allowedRole, children }) {
  const { user, loading } = useAuth()
  if (loading) return null
  const allowedRoles = allowedRole ? (Array.isArray(allowedRole) ? allowedRole : [allowedRole]) : null
  const last = (() => { try { return localStorage.getItem('loginPortal') } catch { return null } })()
  const loginPath = allowedRoles
    ? allowedRoles.includes('PARENT') ? '/parent/login' : allowedRoles.includes('SUPER_ADMIN') ? '/super-admin/login' : allowedRoles.includes('PRINCIPAL') && allowedRoles.length === 1 ? '/principal/login' : allowedRoles.includes('CORRESPONDENT') && allowedRoles.length === 1 ? '/correspondent/login' : allowedRoles.includes('TEACHER') && !allowedRoles.includes('SCHOOL_ADMIN') ? '/teacher/login' : '/school/login'
    : last === 'parent' ? '/parent/login' : last === 'teacher' ? '/teacher/login' : last === 'principal' ? '/principal/login' : last === 'correspondent' ? '/correspondent/login' : '/school/login'
  if (!user) return <Navigate to={loginPath} replace />
  const homePath = user.role === 'SUPER_ADMIN' ? '/super-admin/dashboard' : user.role === 'PARENT' ? '/parent/chat' : '/school/dashboard'
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to={homePath} replace />
  return children ?? <Outlet />
}
