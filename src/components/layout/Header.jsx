import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Bell, Globe, LayoutGrid, LogOut, Menu, MessageCircle, Search, X } from 'lucide-react'
import { api } from '../../api/client'
import { timeAgo, useTenant } from '../common/ui'
import { capWords } from '../../utils/format'
import { useAuth } from '../../context/AuthContext'
import { useConfirm } from '../common/ConfirmProvider'
import { getQuickSearchItems } from './Sidebar'
import { isSchoolAdminRole } from '../../utils/roles'
import './Header.css'

export default function Header({ portal }) {
  const { user, logout } = useAuth()
  const confirm = useConfirm()
  const tenant = useTenant()
  const navigate = useNavigate()
  const location = useLocation()
  const searchRef = useRef(null)
  const searchWrapRef = useRef(null)
  const notificationWrapRef = useRef(null)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [activeResult, setActiveResult] = useState(0)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const dismissedNotificationIds = useRef(new Set())
  const [unreadCount, setUnreadCount] = useState(0)
  const [notificationsLoading, setNotificationsLoading] = useState(false)
  const [notificationsError, setNotificationsError] = useState('')
  const [readingId, setReadingId] = useState('')
  const [lowStock, setLowStock] = useState(null)
  const [lowStockLoading, setLowStockLoading] = useState(false)
  const [lowStockError, setLowStockError] = useState('')

  const signOut = async () => {
    if (!(await confirm('Are you sure you want to sign out?', { title: 'Confirm logout', confirmLabel: 'Yes, Logout', destructive: true }))) return
    await logout()
    navigate(portal === 'super-admin' ? '/super-admin/login' : portal === 'parent' ? '/parent/login' : user?.role === 'TEACHER' ? '/teacher/login' : user?.role === 'PRINCIPAL' ? '/principal/login' : user?.role === 'CORRESPONDENT' ? '/correspondent/login' : '/school/login')
  }
  const searchItems = useMemo(() => getQuickSearchItems(portal, user?.role, tenant), [portal, user?.role, tenant])
  const results = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return []
    return searchItems
      .filter(item => `${item.label} ${item.group} ${item.searchText || ''}`.toLowerCase().includes(needle))
      .sort((a, b) => Number(!a.label.toLowerCase().startsWith(needle)) - Number(!b.label.toLowerCase().startsWith(needle)))
      .slice(0, 8)
  }, [query, searchItems])

  useEffect(() => {
    const onKeyDown = event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
        setSearchOpen(true)
      }
      if (event.key === 'Escape') {
        setSearchOpen(false)
        setNotificationsOpen(false)
      }
      if (!searchWrapRef.current?.contains(document.activeElement)) return
      if (event.key === 'ArrowDown' && results.length) {
        event.preventDefault()
        setActiveResult(index => (index + 1) % results.length)
      } else if (event.key === 'ArrowUp' && results.length) {
        event.preventDefault()
        setActiveResult(index => (index + results.length - 1) % results.length)
      } else if (event.key === 'Enter' && results.length) {
        event.preventDefault()
        const item = results[activeResult] || results[0]
        navigate(item.path)
        setQuery('')
        setSearchOpen(false)
        searchRef.current?.blur()
      }
    }
    const onPointerDown = event => {
      if (!searchWrapRef.current?.contains(event.target)) setSearchOpen(false)
      if (!notificationWrapRef.current?.contains(event.target)) setNotificationsOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [activeResult, navigate, results])

  const canReadNotifications = portal === 'school'
    && tenant?.modules?.includes('NOTIFICATIONS')
    && tenant?.permissions?.NOTIFICATIONS?.includes('view')
  const canReadLowStock = portal === 'school'
    && isSchoolAdminRole(user)
    && tenant?.modules?.includes('INVENTORY')
    && tenant?.permissions?.INVENTORY?.includes('view')
  const notificationId = user?._id || user?.id
  // Sheet 24 Dec #48: School admin – chat icon beside the bell; a pop-up in the middle of the screen (with a sound) when a parent sends a new message
  const canChat = portal === 'school' && isSchoolAdminRole(user) && tenant?.modules?.includes('CHAT') && tenant?.permissions?.CHAT?.includes('view')
  const [chatUnread, setChatUnread] = useState(0), [chatPopup, setChatPopup] = useState(null)
  const lastChatCount = useRef(null)
  const [feedbackPopup, setFeedbackPopup] = useState(null)
  const lastParentFeedbackId = useRef(null)
  const beep = () => { try {
    const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return
    const ctx = new Ctx(), t = ctx.currentTime
    ;[[880, 0], [1320, 0.18]].forEach(([f, d]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.25, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.25); o.connect(g).connect(ctx.destination); o.start(t + d); o.stop(t + d + 0.3) })
    setTimeout(() => ctx.close?.(), 800)
  } catch { /* sound is optional */ } }
  const checkChat = useCallback(async () => {
    try {
      const count = (await api('/school/chat/unread')).data.count || 0
      const before = lastChatCount.current
      lastChatCount.current = count; setChatUnread(count)
      if (before !== null && count > before && !location.pathname.startsWith('/school/chat')) {
        const items = (await api('/school/chat/threads')).data.items || []
        const t = items.filter(x => x.unread > 0 && !x.lastMine).sort((a, b) => String(b.lastAt).localeCompare(String(a.lastAt)))[0]
        setChatPopup({ from: t ? (t.parentName || t.title) : 'A parent', student: t?.studentName || '', text: t?.lastText || 'You have a new message.', count })
        beep()
      }
    } catch { /* chat is optional */ }
  }, [location.pathname])
  useEffect(() => {
    if (!canChat) { setChatUnread(0); lastChatCount.current = null; return undefined }
    checkChat()
    const timer = setInterval(checkChat, 20_000)
    return () => clearInterval(timer)
  }, [canChat, checkChat])
  useEffect(() => { if (location.pathname.startsWith('/school/chat')) setChatPopup(null) }, [location.pathname])
  const canReadFeedback = portal === 'school'
    && tenant?.modules?.includes('FEEDBACK')
    && tenant?.permissions?.FEEDBACK?.includes('view')
  const checkParentFeedback = useCallback(async () => {
    try {
      const response = await api('/school/feedback?limit=100')
      const latest = (response.data.items || []).filter(item => item.reporterRole === 'PARENT')
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0]
      if (!latest) return
      const previousId = lastParentFeedbackId.current
      lastParentFeedbackId.current = String(latest._id)
      if (previousId && previousId !== String(latest._id) && !location.pathname.startsWith('/school/feedback')) {
        setFeedbackPopup({ from: latest.reporterUserId?.name || 'A parent', subject: latest.subject || 'New parent feedback', message: latest.message || '' })
        beep()
      }
    } catch { /* feedback alerts are optional */ }
  }, [location.pathname])
  useEffect(() => {
    if (!canReadFeedback) { lastParentFeedbackId.current = null; setFeedbackPopup(null); return undefined }
    checkParentFeedback()
    const timer = setInterval(checkParentFeedback, 20_000)
    return () => clearInterval(timer)
  }, [canReadFeedback, checkParentFeedback])
  useEffect(() => { if (location.pathname.startsWith('/school/feedback')) setFeedbackPopup(null) }, [location.pathname])
  const lowStockCount = lowStock?.count || 0
  const alertCount = unreadCount + lowStockCount
  const canReadAlerts = canReadNotifications || canReadLowStock

  const loadNotifications = useCallback(async () => {
    setNotificationsLoading(true)
    setNotificationsError('')
    try {
      const [response, unreadResponse] = await Promise.all([
        api('/school/notifications?limit=100&unread=true'),
        api('/school/notifications/unread-count'),
      ])
      setNotifications((response.data.items || []).filter(item => !dismissedNotificationIds.current.has(String(item._id))))
      setUnreadCount(unreadResponse.data.count)
    } catch (error) {
      setNotificationsError(error.message)
    } finally {
      setNotificationsLoading(false)
    }
  }, [])

  const loadLowStock = useCallback(async () => {
    setLowStockLoading(true)
    setLowStockError('')
    try {
      const response = await api('/school/inventory/low-stock')
      setLowStock(response.data)
    } catch (error) {
      setLowStockError(error.message)
    } finally {
      setLowStockLoading(false)
    }
  }, [])

  useEffect(() => {
    if (canReadNotifications) loadNotifications()
    else { setNotifications([]); setUnreadCount(0) }
    if (canReadLowStock) loadLowStock()
    else setLowStock(null)
    if (!canReadNotifications && !canReadLowStock) return undefined
    const timer = setInterval(() => {
      if (canReadNotifications) loadNotifications()
      if (canReadLowStock) loadLowStock()
    }, 60_000)
    return () => clearInterval(timer)
  }, [canReadLowStock, canReadNotifications, loadLowStock, loadNotifications])

  // sheet 27 Dec #62: opening the bell marks what this login can see as read (other logins keep their own count)
  const markAllRead = useCallback(async () => {
    try { await api('/school/notifications/read-all', { method: 'PATCH' }); setUnreadCount(0) } catch { /* older server: count stays */ }
  }, [])
  useEffect(() => {
    const h = () => { setUnreadCount(0); setNotifications([]) }
    window.addEventListener('tq-notifications-read', h); return () => window.removeEventListener('tq-notifications-read', h)
  }, [])
  const toggleNotifications = () => {
    const next = !notificationsOpen
    setNotificationsOpen(next)
    setSearchOpen(false)
    if (next && canReadNotifications) loadNotifications().then(markAllRead)
    if (next && canReadLowStock) loadLowStock()
  }

  const openNotification = async item => {
    const isRead = item.readBy?.some(id => String(id?._id || id) === String(notificationId))
    if (!isRead) {
      setReadingId(String(item._id))
      try {
        await api(`/school/notifications/${item._id}/read`, { method: 'PATCH' })
      } catch (error) {
        setNotificationsError(error.message)
        setReadingId('')
        return
      }
      setReadingId('')
    }
    dismissedNotificationIds.current.add(String(item._id))
    setNotifications(items => items.filter(notification => String(notification._id) !== String(item._id)))
    try {
      const response = await api('/school/notifications/unread-count')
      setUnreadCount(response.data.count)
    } catch (error) {
      setNotificationsError(error.message)
      if (!isRead) setUnreadCount(count => Math.max(0, count - 1))
    }
    setNotificationsOpen(false)
    navigate('/school/notifications')
  }

  const openSearchResult = item => {
    navigate(item.path)
    setQuery('')
    setSearchOpen(false)
    searchRef.current?.blur()
  }

  return <header className="topbar">
    <div className="mobile-menu" aria-hidden="true"><Menu size={20} /></div>
    <div className="breadcrumb">Workspace <span>/</span> <strong>{portal === 'super-admin' ? 'Super Admin' : portal === 'parent' ? 'Parent Portal' : user?.role === 'TEACHER' ? 'Staff' : user?.role === 'TRANSPORT_MANAGER' ? 'Transport Manager' : user?.role === 'PRINCIPAL' ? 'Principal' : user?.role === 'CORRESPONDENT' ? 'Correspondent' : 'School Admin'}</strong></div>
    <div className="topbar-actions">
      {portal === 'school' && tenant?.website?.enabled && isSchoolAdminRole(user) && <div className="ws-switch" role="tablist" aria-label="Workspace" data-testid="ws-switch">
        <button type="button" role="tab" aria-selected={!location.pathname.startsWith('/school/website')} className={!location.pathname.startsWith('/school/website') ? 'on' : ''} onClick={() => navigate('/school/dashboard')}><LayoutGrid size={14} /> ERP</button>
        <button type="button" role="tab" aria-selected={location.pathname.startsWith('/school/website')} className={location.pathname.startsWith('/school/website') ? 'on' : ''} onClick={() => navigate('/school/website')}><Globe size={14} /> Website</button>
      </div>}
      <div className="header-search-wrap" ref={searchWrapRef}>
        <div className="search-box" role="search">
          <Search size={16} aria-hidden="true" />
          <input ref={searchRef} value={query} placeholder="Search pages and modules..." aria-label="Search pages and modules" aria-expanded={searchOpen && !!query.trim()} aria-controls="header-search-results"
            onFocus={() => { setSearchOpen(true); setNotificationsOpen(false) }}
            onChange={event => { setQuery(event.target.value); setActiveResult(0); setSearchOpen(true) }} />
          {query ? <button type="button" className="search-clear" aria-label="Clear search" onClick={() => { setQuery(''); setActiveResult(0); searchRef.current?.focus() }}><X size={14} /></button> : <kbd>⌘ K</kbd>}
        </div>
        {searchOpen && !!query.trim() && <div className="header-popover search-popover" id="header-search-results" role="listbox">
          <div className="popover-eyebrow">Quick navigation</div>
          {results.length ? results.map((item, index) => <button type="button" role="option" aria-selected={index === activeResult} className={`search-result ${index === activeResult ? 'selected' : ''}`} key={`${item.path}-${item.label}`} onMouseEnter={() => setActiveResult(index)} onClick={() => openSearchResult(item)}>
            <span className="search-result-icon"><Search size={15} /></span><span className="search-result-copy"><strong>{item.label}</strong><small>{item.group}</small></span><span className="search-result-enter">↵</span>
          </button>) : <div className="popover-empty">{searchItems.length ? 'No matching pages or modules.' : 'Navigation is loading or no pages are available for this account.'}</div>}
          <div className="popover-footnote">Use ↑ ↓ to navigate · Enter to open · Esc to close</div>
        </div>}
      </div>

      {canChat && <button type="button" className="icon-button notification-button" aria-label={chatUnread ? `Chat, ${chatUnread} unread` : 'Chat'} title="Messages from parents" onClick={() => navigate('/school/chat')}>
        <MessageCircle size={19} />{chatUnread > 0 && <span className="notification-count chat-count">{chatUnread > 9 ? '9+' : chatUnread}</span>}
      </button>}
      {chatPopup && <div className="chat-popup-backdrop" role="alertdialog" aria-label="New chat message">
        <div className="chat-popup">
          <div className="chat-popup-icon"><MessageCircle size={22} /></div>
          <strong>New message{chatPopup.count > 1 ? `s (${chatPopup.count} unread)` : ''}</strong>
          <span className="chat-popup-from">{chatPopup.from}{chatPopup.student ? ` · ${chatPopup.student}` : ''}</span>
          <p>{chatPopup.text.length > 160 ? chatPopup.text.slice(0, 160) + '…' : chatPopup.text}</p>
          <div className="chat-popup-actions"><button type="button" className="secondary-button" onClick={() => setChatPopup(null)}>Later</button><button type="button" className="primary-button" onClick={() => { setChatPopup(null); navigate('/school/chat') }}>Open chat</button></div>
        </div>
      </div>}
      {feedbackPopup && <div className="chat-popup-backdrop" role="alertdialog" aria-label="New parent feedback">
        <div className="chat-popup">
          <div className="chat-popup-icon"><MessageCircle size={22} /></div>
          <strong>New parent feedback</strong>
          <span className="chat-popup-from">{feedbackPopup.from} · {feedbackPopup.subject}</span>
          <p>{feedbackPopup.message.length > 160 ? `${feedbackPopup.message.slice(0, 160)}…` : feedbackPopup.message || 'A parent has submitted feedback.'}</p>
          <div className="chat-popup-actions"><button type="button" className="secondary-button" onClick={() => setFeedbackPopup(null)}>Later</button><button type="button" className="primary-button" onClick={() => { setFeedbackPopup(null); navigate('/school/feedback') }}>Review feedback</button></div>
        </div>
      </div>}
      <div className="notification-wrap" ref={notificationWrapRef}>
        <button type="button" className="icon-button notification-button" aria-label={alertCount ? `Notifications, ${alertCount} alerts` : 'Notifications'} aria-expanded={notificationsOpen} onClick={toggleNotifications}>
          <Bell size={19} />
          {alertCount > 0 && <span className="notification-count">{alertCount > 9 ? '9+' : alertCount}</span>}
        </button>
        {notificationsOpen && <section className="header-popover notification-popover" aria-label="Notifications">
          <div className="notification-popover-heading"><div><strong>Notifications</strong><span>{canReadAlerts ? (alertCount ? `${unreadCount} unread · ${lowStockCount} low stock` : 'You’re all caught up') : 'Updates and alerts'}</span></div>
            {canReadAlerts && <button type="button" className="notification-refresh" disabled={notificationsLoading || lowStockLoading} onClick={() => { if (canReadNotifications) loadNotifications(); if (canReadLowStock) loadLowStock() }}>{notificationsLoading || lowStockLoading ? 'Loading…' : 'Refresh'}</button>}
          </div>
          {notificationsError && <div className="notification-error">{notificationsError}</div>}
          {lowStockError && <div className="notification-error">{lowStockError}</div>}
          {!canReadAlerts ? <div className="notification-empty"><span className="notification-empty-icon"><Bell size={20} /></span><strong>No alerts available</strong><span>{portal === 'super-admin' ? 'Platform alerts will appear here when available.' : 'School notices will appear here when the Notifications module is enabled.'}</span></div>
            : <>
              {canReadLowStock && <section className="low-stock-alerts">
                <div className="low-stock-alert-heading"><strong>Low stock</strong><span>{lowStockCount} item{lowStockCount === 1 ? '' : 's'}</span></div>
                {lowStockLoading && !lowStock ? <div className="notification-loading">Checking inventory…</div>
                  : lowStockCount ? <div className="low-stock-alert-list">{lowStock.items.slice(0, 6).map(item => <button type="button" key={item._id} className="low-stock-alert-item" onClick={() => { setNotificationsOpen(false); navigate('/school/inventory') }}>
                    <span><strong>{capWords(item.name)}</strong><small>{item.quantity}{item.unit ? ` ${item.unit}` : ''} left · minimum {item.minStock}</small></span><b>{item.shortBy || 0} short</b>
                  </button>)}</div>
                    : <div className="low-stock-alert-clear">No items are below their minimum stock.</div>}
                {lowStockCount > 6 && <button type="button" className="notification-footer" onClick={() => { setNotificationsOpen(false); navigate('/school/inventory') }}>View all {lowStockCount} items</button>}
              </section>}
              {canReadNotifications && (notificationsLoading && !notifications.length ? <div className="notification-loading">Loading your latest notices…</div>
              : notifications.length ? <div className="notification-list">{notifications.slice(0, 8).map(item => {
                const isRead = item.readBy?.some(id => String(id?._id || id) === String(notificationId))
                return <button type="button" className={`notification-item ${isRead ? 'read' : 'unread'}`} key={item._id} onClick={() => openNotification(item)} disabled={readingId === String(item._id)}>
                  <span className={`notification-status-dot ${isRead ? '' : 'unread'}`} />
                  <span className="notification-item-copy"><strong>{item.title}</strong>{item.body && <span>{item.body}</span>}<small>{item.createdAt ? timeAgo(item.createdAt) : 'School notice'}{item.audience ? ` · ${item.audience === 'ALL' ? 'Everyone' : item.audience.toLowerCase()}` : ''}</small></span>
                  {readingId === String(item._id) && <span className="notification-reading">Opening…</span>}
                </button>
              })}</div>
                : <div className="notification-empty"><span className="notification-empty-icon"><Bell size={20} /></span><strong>No recent notifications</strong><span>New school notices and important updates will show up here.</span></div>)}
            </>}
          {canReadNotifications && <button type="button" className="notification-footer" onClick={() => { setNotificationsOpen(false); navigate('/school/notifications') }}>View all notifications</button>}
        </section>}
      </div>
      <div className="top-divider" />
      <div className="profile" style={{ cursor: 'pointer' }} title={portal === 'parent' ? 'Parent chat' : 'Settings'} onClick={() => navigate(portal === 'parent' ? '/parent/chat' : `/${portal}/settings`)}>
        <div className="avatar">{(user?.email || 'SA').slice(0, 2).toUpperCase()}</div>
        <div className="profile-copy"><strong>{portal === 'super-admin' ? 'Super Admin' : user?.role === 'PARENT' ? (user?.name || 'Parent') : user?.role === 'TEACHER' ? (user?.name || 'Teacher') : user?.name || 'School Admin'}</strong><span>{user?.email || 'admin@schoolflow.app'}</span></div>
        <button className="icon-button" onClick={event => { event.stopPropagation(); signOut() }} title="Sign out"><LogOut size={17} /></button>
      </div>
    </div>
  </header>
}
