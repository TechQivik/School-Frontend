import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../api/client'
import { resetTenantCache } from '../components/common/ui'
const AuthContext = createContext(null)
const WEB_ROLES = ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'CORRESPONDENT', 'TEACHER', 'PARENT', 'TRANSPORT_MANAGER']
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => { api('/auth/me').then(r => setUser(WEB_ROLES.includes(r.data.user.role) ? r.data.user : null)).catch(() => setUser(null)).finally(() => setLoading(false)) }, [])
  const login = async (portal, email, password) => {
    const loginPaths = {
      'super-admin': '/auth/super-admin/login',
      school: '/auth/school/login',
      teacher: '/auth/school/login',
      principal: '/auth/principal/login',
      correspondent: '/auth/correspondent/login',
      parent: '/auth/school/login',
    }
    const r = await api(loginPaths[portal], { method: 'POST', body: { email, password } })
    const role = r.data.user.role
    const reject = async msg => { await api('/auth/logout', { method: 'POST' }).catch(() => {}); throw new Error(msg) }
    if (!WEB_ROLES.includes(role)) await reject('Student logins are available in the mobile app only. Please use the school mobile app.')
    // the Transport Manager (Transport Logistics add-on) signs in on the School login page too
    if (portal === 'school' && role !== 'SCHOOL_ADMIN' && role !== 'TRANSPORT_MANAGER') await reject('This is the School Admin login. Please use the login page for your account role.')
    if (portal === 'teacher' && role !== 'TEACHER') await reject('This is the Teacher login. School administrators sign in at the School login page (/school/login).')
    if (portal === 'principal' && role !== 'PRINCIPAL') await reject('This is the Principal login. Please use the login page for your account role.')
    if (portal === 'correspondent' && role !== 'CORRESPONDENT') await reject('This is the Correspondent login. Please use the login page for your account role.')
    if (portal === 'parent' && role !== 'PARENT') await reject('This is the Parent login. Please sign in with a parent account.')
    try { localStorage.setItem('loginPortal', portal) } catch { /* private mode */ }
    resetTenantCache(); setUser(r.data.user); return r.data.user
  }
  const logout = async () => { try { await api('/auth/logout', { method: 'POST' }) } finally { resetTenantCache(); setUser(null) } }
  // Re-read the signed-in user (e.g. after renewing the school plan)
  const refreshUser = async () => { const r = await api('/auth/me'); resetTenantCache(); setUser(WEB_ROLES.includes(r.data.user.role) ? r.data.user : null); return r.data.user }
  const value = useMemo(() => ({ user, loading, login, logout, refreshUser }), [user, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export const useAuth = () => useContext(AuthContext)
