import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../api/client'
import { resetTenantCache } from '../components/common/ui'
const AuthContext = createContext(null)
const WEB_ROLES = ['SUPER_ADMIN', 'SCHOOL_ADMIN', 'TEACHER']   // parents and students sign in on the mobile app
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => { api('/auth/me').then(r => setUser(WEB_ROLES.includes(r.data.user.role) ? r.data.user : null)).catch(() => setUser(null)).finally(() => setLoading(false)) }, [])
  const login = async (portal, email, password) => {
    const r = await api(portal === 'super-admin' ? '/auth/super-admin/login' : '/auth/school/login', { method: 'POST', body: { email, password } })
    if (!WEB_ROLES.includes(r.data.user.role)) { await api('/auth/logout', { method: 'POST' }).catch(() => {}); throw new Error('Parent and student logins are available in the mobile app only. Please use the school mobile app.') }
    resetTenantCache(); setUser(r.data.user); return r.data.user
  }
  const logout = async () => { try { await api('/auth/logout', { method: 'POST' }) } finally { resetTenantCache(); setUser(null) } }
  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export const useAuth = () => useContext(AuthContext)
