import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../api/client'
import { resetTenantCache } from '../components/common/ui'
const AuthContext = createContext(null)
const WEB_ROLES = ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER', 'PARENT']
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => { api('/auth/me').then(r => setUser(WEB_ROLES.includes(r.data.user.role) ? r.data.user : null)).catch(() => setUser(null)).finally(() => setLoading(false)) }, [])
  const login = async (portal, email, password) => {
    const r = await api(portal === 'super-admin' ? '/auth/super-admin/login' : '/auth/school/login', { method: 'POST', body: { email, password } })
    const role = r.data.user.role
    const reject = async msg => { await api('/auth/logout', { method: 'POST' }).catch(() => {}); throw new Error(msg) }
    if (!WEB_ROLES.includes(role)) await reject('Student logins are available in the mobile app only. Please use the school mobile app.')
    if (portal === 'school' && role !== 'SCHOOL_ADMIN') await reject('This is the School Admin login. Please use the login page for your account role.')
    if (portal === 'teacher' && role !== 'TEACHER') await reject('This is the Teacher login. School administrators sign in at the School login page (/school/login).')
    if (portal === 'parent' && role !== 'PARENT') await reject('This is the Parent login. Please sign in with a parent account.')
    try { localStorage.setItem('loginPortal', portal) } catch { /* private mode */ }
    resetTenantCache(); setUser(r.data.user); return r.data.user
  }
  const logout = async () => { try { await api('/auth/logout', { method: 'POST' }) } finally { resetTenantCache(); setUser(null) } }
  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export const useAuth = () => useContext(AuthContext)
