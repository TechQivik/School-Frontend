import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import { useTenant } from '../common/ui'

export default function MainLayout({ portal }) {
  const tenant = useTenant()
  const [theme, setTheme] = useState(tenant?.theme || 'BLUE')
  useEffect(() => { setTheme(tenant?.theme || 'BLUE') }, [tenant?.theme])
  useEffect(() => {
    const updateTheme = event => setTheme(event.detail || 'BLUE')
    window.addEventListener('school-theme-change', updateTheme)
    return () => window.removeEventListener('school-theme-change', updateTheme)
  }, [])
  return <div className="app-shell" data-school-theme={theme}>
    <Sidebar portal={portal} />
    <div className="main-area"><Header portal={portal} /><main className="page-content"><Outlet /></main></div>
  </div>
}
