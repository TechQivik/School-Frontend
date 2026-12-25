import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import { useTenant } from '../common/ui'

export default function MainLayout({ portal }) {
  const tenant = useTenant()
  const [theme, setTheme] = useState(tenant?.theme || 'BLUE')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  useEffect(() => { setTheme(tenant?.theme || 'BLUE') }, [tenant?.theme])
  useEffect(() => {
    const updateTheme = event => setTheme(event.detail || 'BLUE')
    window.addEventListener('school-theme-change', updateTheme)
    return () => window.removeEventListener('school-theme-change', updateTheme)
  }, [])
  const branding = tenant?.branding || {}
  const hasBranding = Boolean(branding.buttonColor || branding.textColor || branding.backgroundColor)
  const brandingStyle = {
    ...(branding.buttonColor ? { '--school-button': branding.buttonColor } : {}),
    ...(branding.textColor ? { '--school-text': branding.textColor, '--ink': branding.textColor } : {}),
    ...(branding.backgroundColor ? { '--school-background': branding.backgroundColor, '--bg': branding.backgroundColor } : {}),
    ...(branding.modalBackgroundColor ? { '--school-modal-background': branding.modalBackgroundColor } : {}),
    ...(branding.modalTextColor ? { '--school-modal-text': branding.modalTextColor } : {}),
    ...(branding.modalButtonColor ? { '--school-modal-button': branding.modalButtonColor } : {}),
  }
  return <div className={`app-shell ${sidebarCollapsed ? 'sidebar-is-collapsed' : ''}`} data-school-theme={theme} data-school-branding={hasBranding ? 'true' : undefined} style={brandingStyle}>
    <Sidebar portal={portal} collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(value => !value)} />
    <div className="main-area"><Header portal={portal} /><main className="page-content"><Outlet /></main></div>
  </div>
}
