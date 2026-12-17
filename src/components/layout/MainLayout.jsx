import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'

export default function MainLayout({ portal }) {
  return <div className="app-shell">
    <Sidebar portal={portal} />
    <div className="main-area"><Header portal={portal} /><main className="page-content"><Outlet /></main></div>
  </div>
}
