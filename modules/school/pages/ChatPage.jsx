import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Bell, BellOff, Check, Clock3, Download, FileText, MessageCircle, RefreshCw, Search, Send, Settings2, ShieldCheck, UserRound } from 'lucide-react'
import { api, downloadFile, viewFile } from '../../../api/client'
import { useAuth } from '../../../context/AuthContext'
import { isSchoolAdminRole } from '../../../utils/roles'
import './ChatPage.css'

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1'
const kb = n => n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round((n || 0) / 1024))} KB`
/** Photos / files sent from the mobile app (sheet 24 Dec #61): photo shown in the bubble (small preview first, then the full photo); other files can be opened or downloaded. */
function ChatAttachment({ threadId, attachment }) {
  const path = `/school/chat/threads/${threadId}/files/${attachment.fileId}`
  const isImage = /^image\//.test(attachment.mimeType || '')
  const [src, setSrc] = useState(attachment.thumb || '')
  useEffect(() => {
    if (!isImage) return undefined
    let url = '', live = true
    fetch(API_BASE + path, { credentials: 'include' }).then(r => r.ok ? r.blob() : null).then(b => { if (b && live) { url = URL.createObjectURL(b); setSrc(url) } }).catch(() => {})
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [path, isImage])
  if (isImage) return <button type="button" className="chat-photo" title="Open photo" onClick={() => viewFile(path).catch(() => {})}>{src ? <img src={src} alt={attachment.name || 'Photo'} /> : <span>Loading photo…</span>}</button>
  return <div className="chat-file"><FileText size={18} /><span><strong>{attachment.name || 'File'}</strong><small>{kb(attachment.size)}</small></span>
    <button type="button" className="text-link" onClick={() => viewFile(path).catch(() => {})}>Open</button><button type="button" className="text-link" onClick={() => downloadFile(path, attachment.name || 'file').catch(() => {})}><Download size={14} /></button></div>
}

const roleLabel = role => ({ PARENT: 'Parent', TEACHER: 'Teaching Staff', SCHOOL_ADMIN: 'School Administration', PRINCIPAL: 'Principal', CORRESPONDENT: 'Correspondent' }[role] || 'School')
const sameId = (a, b) => String(a?._id || a || '') === String(b?._id || b || '')

export default function ChatPage() {
  const { user } = useAuth()
  const role = user?.role
  const isAdmin = isSchoolAdminRole(user)
  const isParent = role === 'PARENT'
  const [settings, setSettings] = useState(null)
  const [settingsError, setSettingsError] = useState('')
  const [settingsMessage, setSettingsMessage] = useState('')
  const [savingSettings, setSavingSettings] = useState(false)
  const [threads, setThreads] = useState([])
  const [contacts, setContacts] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [hasOlderMessages, setHasOlderMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [browserAlerts, setBrowserAlerts] = useState(typeof Notification !== 'undefined' && Notification.permission === 'granted')
  const [requestingAlerts, setRequestingAlerts] = useState(false)
  const cursorRef = useRef(null)
  const bottomRef = useRef(null)
  const threadSnapshotRef = useRef(null)
  const selectedIdRef = useRef('')
  selectedIdRef.current = selectedId

  const selectedThread = threads.find(thread => sameId(thread._id, selectedId))
  const canChat = !!settings?.enabled
    && (role !== 'TEACHER' || settings.parentTeacherEnabled)
    && (role !== 'PARENT' || settings.parentTeacherEnabled || settings.parentSchoolEnabled)

  useEffect(() => {
    let active = true
    api('/school/chat/settings')
      .then(response => { if (active) setSettings(response.data.settings) })
      .catch(cause => { if (active) setSettingsError(cause.message) })
    return () => { active = false }
  }, [])

  const refreshLists = useCallback(async () => {
    const [threadResult, contactResult] = await Promise.all([
      api('/school/chat/threads'),
      role === 'PARENT' || role === 'TEACHER' ? api('/school/chat/contacts') : Promise.resolve(null),
    ])
    const nextThreads = threadResult.data.items || []
    const previousThreads = threadSnapshotRef.current
    if (previousThreads && document.visibilityState === 'hidden' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      for (const thread of nextThreads) {
        const previous = previousThreads.get(String(thread._id))
        if (previous && previous.lastAt !== thread.lastAt && !thread.lastMine && String(thread._id) !== selectedIdRef.current) {
          const notification = new Notification(`${thread.title} sent a message`, { body: thread.lastText || 'You have a new message.', tag: `chat-${thread._id}` })
          notification.onclick = () => { window.focus(); notification.close() }
        }
      }
    }
    threadSnapshotRef.current = new Map(nextThreads.map(thread => [String(thread._id), thread]))
    setThreads(nextThreads)
    if (contactResult) setContacts(contactResult.data.items || [])
    setSelectedId(current => nextThreads.some(thread => sameId(thread._id, current)) ? current : String(nextThreads[0]?._id || ''))
  }, [role])

  useEffect(() => {
    if (!canChat) {
      setThreads([])
      setContacts([])
      setSelectedId('')
      setMessages([])
      return undefined
    }
    let active = true
    let loading = false
    const refresh = async () => {
      if (loading) return
      loading = true
      try {
        await refreshLists()
        if (active) setError('')
      } catch (cause) {
        if (active) setError(cause.message)
      } finally { loading = false }
    }
    refresh()
    const timer = window.setInterval(refresh, 5000)
    return () => { active = false; window.clearInterval(timer) }
  }, [canChat, refreshLists])

  useEffect(() => {
    if (!canChat || !selectedId) {
      setMessages([])
      cursorRef.current = null
      return undefined
    }
    let active = true
    let loading = false
    setMessages([])
    cursorRef.current = null
    setLoadingMessages(true)
    const poll = async () => {
      if (loading) return
      loading = true
      const previous = cursorRef.current?.threadId === selectedId && cursorRef.current.id ? cursorRef.current : null
      const path = previous
        ? `/school/chat/threads/${selectedId}/messages?afterId=${encodeURIComponent(previous.id)}`
        : `/school/chat/threads/${selectedId}/messages?limit=50`
      try {
        const response = await api(path)
        if (!active) return
        const incoming = response.data.items || []
        if (previous) {
          setMessages(current => {
            const existing = new Set(current.map(message => String(message._id)))
            return [...current, ...incoming.filter(message => !existing.has(String(message._id)))]
          })
          const newMessages = incoming.filter(message => !message.mine)
          if (newMessages.length && document.visibilityState === 'hidden' && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            const last = newMessages[newMessages.length - 1]
            const notification = new Notification(`${selectedThread?.title || roleLabel(last.senderRole)} sent a message`, { body: last.text, tag: `chat-${selectedId}` })
            notification.onclick = () => { window.focus(); notification.close() }
          }
        } else {
          setMessages(incoming)
          setHasOlderMessages(incoming.length === 50)
        }
        const last = incoming[incoming.length - 1] || (!previous ? null : null)
        if (last) cursorRef.current = { threadId: selectedId, id: last._id }
        else if (!previous) cursorRef.current = { threadId: selectedId, id: '' }
        setThreads(current => current.map(thread => sameId(thread._id, selectedId) ? { ...thread, unread: 0 } : thread))
        setError('')
      } catch (cause) {
        if (active) setError(cause.message)
      } finally {
        if (active) setLoadingMessages(false)
        loading = false
      }
    }
    poll()
    const timer = window.setInterval(poll, 2500)
    return () => { active = false; window.clearInterval(timer) }
  }, [canChat, selectedId, selectedThread?.title])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages.length])

  const visibleContacts = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return contacts.filter(contact => !needle || `${contact.name} ${contact.studentName} ${contact.className} ${(contact.subjects || []).join(' ')}`.toLocaleLowerCase().includes(needle))
  }, [contacts, query])
  const visibleThreads = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    return threads.filter(thread => !needle || `${thread.title} ${thread.studentName} ${thread.className} ${thread.parentName} ${thread.teacherName}`.toLocaleLowerCase().includes(needle))
  }, [threads, query])

  const selectThread = id => {
    cursorRef.current = null
    setMessages([])
    setHasOlderMessages(false)
    setSelectedId(String(id))
  }

  const openContact = async contact => {
    setError('')
    try {
      const body = isParent
        ? { studentId: contact.studentId, teacherUserId: contact.teacherUserId }
        : { studentId: contact.studentId, parentUserId: contact.parentUserId }
      const response = await api('/school/chat/threads', { method: 'POST', body })
      const thread = response.data.thread
      setThreads(current => [thread, ...current.filter(item => !sameId(item._id, thread._id))])
      selectThread(thread._id)
    } catch (cause) { setError(cause.message) }
  }

  const sendMessage = async event => {
    event?.preventDefault()
    const text = draft.trim()
    if (!text || !selectedThread || selectedThread.readOnly || sending) return
    setSending(true)
    setError('')
    try {
      const response = await api(`/school/chat/threads/${selectedId}/messages`, { method: 'POST', body: { text } })
      const message = response.data.message
      setMessages(current => [...current.filter(item => !sameId(item._id, message._id)), message])
      cursorRef.current = { threadId: selectedId, id: message._id }
      setDraft('')
      setThreads(current => current.map(thread => sameId(thread._id, selectedId)
        ? { ...thread, lastText: message.text, lastAt: message.createdAt, lastMine: true }
        : thread))
    } catch (cause) { setError(cause.message) }
    finally { setSending(false) }
  }

  const loadOlderMessages = async () => {
    const first = messages[0]
    if (!first || loadingOlder) return
    setLoadingOlder(true)
    setError('')
    try {
      const response = await api(`/school/chat/threads/${selectedId}/messages?beforeId=${encodeURIComponent(first._id)}&limit=50`)
      const older = response.data.items || []
      setMessages(current => [...older, ...current.filter(message => !older.some(item => sameId(item._id, message._id)))])
      setHasOlderMessages(older.length === 50)
    } catch (cause) { setError(cause.message) }
    finally { setLoadingOlder(false) }
  }

  const saveSettings = async event => {
    event.preventDefault()
    setSavingSettings(true)
    setSettingsError('')
    setSettingsMessage('')
    try {
      const response = await api('/school/chat/settings', { method: 'PUT', body: settings })
      setSettings(response.data.settings)
      setSettingsMessage('Communication settings saved.')
    } catch (cause) { setSettingsError(cause.message) }
    finally { setSavingSettings(false) }
  }

  const enableBrowserAlerts = async () => {
    if (typeof Notification === 'undefined') return
    setRequestingAlerts(true)
    try { setBrowserAlerts((await Notification.requestPermission()) === 'granted') }
    finally { setRequestingAlerts(false) }
  }

  return <section className="chat-page">
    <div className="chat-page-heading">
      <div><div className="eyebrow">SCHOOL COMMUNITY</div><h1>Messages</h1><p>Secure conversations between parents, teachers, and school administration.</p></div>
      {typeof Notification !== 'undefined' && !browserAlerts && <button className="secondary-button chat-alert-button" onClick={enableBrowserAlerts} disabled={requestingAlerts}><Bell size={15} />{requestingAlerts ? 'Requesting…' : 'Enable browser alerts'}</button>}
      {browserAlerts && <span className="chat-alert-enabled"><Bell size={14} /> Browser alerts enabled</span>}
    </div>

    {isAdmin && settings && <form className="chat-settings-panel" onSubmit={saveSettings}>
      <div className="chat-settings-title"><span className="chat-settings-icon"><Settings2 size={18} /></span><div><strong>Communication access</strong><small>Manage which school community members can start and continue conversations.</small></div></div>
      <label className="chat-toggle"><input type="checkbox" checked={settings.enabled} onChange={event => setSettings(current => ({ ...current, enabled: event.target.checked }))} /><span><b>Chat module</b><small>Enable or disable all chat access.</small></span></label>
      <label className="chat-toggle"><input type="checkbox" checked={settings.parentTeacherEnabled} onChange={event => setSettings(current => ({ ...current, parentTeacherEnabled: event.target.checked }))} /><span><b>Parent–Teacher</b><small>Parents and assigned teachers may chat.</small></span></label>
      <label className="chat-toggle"><input type="checkbox" checked={settings.parentSchoolEnabled} onChange={event => setSettings(current => ({ ...current, parentSchoolEnabled: event.target.checked }))} /><span><b>Parent–School Administration</b><small>Parents may contact the School office.</small></span></label>
      <div className="chat-settings-actions">{settingsMessage && <span className="chat-saved"><Check size={14} />{settingsMessage}</span>}{settingsError && <span className="chat-error-text">{settingsError}</span>}<button className="primary-button" disabled={savingSettings}>{savingSettings ? 'Saving…' : 'Save access settings'}</button></div>
    </form>}

    {settingsError && <div className="chat-banner chat-banner-error">{settingsError}</div>}
    {!settings && !settingsError && <div className="chat-loading"><RefreshCw size={17} className="chat-spin" /> Loading chat access…</div>}
    {settings && !canChat && <div className="chat-banner"><ShieldCheck size={20} /><div><strong>Chat is unavailable</strong><span>{!settings.enabled ? 'Chat has been disabled by your School Admin.' : 'Your School Admin has disabled chat for your account.'}</span></div></div>}
    {settings && canChat && <>
      {error && <div className="chat-banner chat-banner-error">{error}</div>}
      <div className="chat-workspace">
        <aside className="chat-sidebar">
          <div className="chat-side-heading"><div><strong>{isAdmin ? 'Inbox' : 'Conversations'}</strong><small>{isAdmin ? 'School communication' : 'Your school contacts'}</small></div><span className="chat-thread-count">{threads.length}</span></div>
          <label className="chat-search"><Search size={15} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search conversations" /></label>
          {!isAdmin && <div className="chat-contact-list">
            <div className="chat-list-label">{isParent ? 'Teachers for your children' : 'Parents in your classes'}</div>
            {visibleContacts.length ? visibleContacts.map((contact, index) => <button className="chat-contact" key={`${contact.studentId}-${contact.teacherUserId || contact.parentUserId}-${index}`} onClick={() => openContact(contact)}>
              <span className={`chat-avatar ${contact.office ? 'office' : ''}`}>{contact.office ? <ShieldCheck size={18} /> : <UserRound size={18} />}</span>
              <span className="chat-contact-copy"><strong>{contact.name}</strong><small>{contact.studentName} · {contact.className}</small><small className="chat-contact-detail">{contact.office ? 'School Administration' : (contact.subjects || []).join(', ') || 'Teaching Staff'}</small></span>
              <MessageCircle size={15} className="chat-contact-icon" />
            </button>) : <div className="chat-list-empty">{isParent ? 'No teachers or School office contacts are enabled for your child.' : 'No parents are available for your assigned classes.'}</div>}
          </div>}
          <div className="chat-list-label chat-conversation-label">Recent conversations</div>
          <div className="chat-thread-list">
            {visibleThreads.length ? visibleThreads.map(thread => <button key={thread._id} className={`chat-thread ${sameId(thread._id, selectedId) ? 'selected' : ''}`} onClick={() => selectThread(thread._id)}>
              <span className="chat-avatar"><UserRound size={18} /></span>
              <span className="chat-thread-copy"><strong>{thread.title}</strong><small>{thread.lastText || `${thread.studentName} · ${thread.className}`}</small><small className="chat-thread-meta">{thread.studentName}{thread.className ? ` · ${thread.className}` : ''}</small></span>
              <span className="chat-thread-status">{thread.unread > 0 && <b>{thread.unread > 9 ? '9+' : thread.unread}</b>}{thread.lastAt && <small>{new Date(thread.lastAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>}</span>
            </button>) : <div className="chat-list-empty">{isAdmin ? 'No conversations yet. Parent office chats will appear here.' : 'Start a conversation by choosing a contact above.'}</div>}
          </div>
        </aside>

        <section className="chat-conversation">
          {selectedThread ? <>
            <header className="chat-conversation-header"><span className="chat-avatar"><UserRound size={18} /></span><div><strong>{selectedThread.title}</strong><small>{selectedThread.studentName}{selectedThread.className ? ` · ${selectedThread.className}` : ''}{selectedThread.office ? ' · School office' : ''}</small></div><span className="chat-live-status"><i /> Live updates</span></header>
            {selectedThread.readOnly && <div className="chat-read-only"><ShieldCheck size={15} /> This conversation is visible to administration for review. Only its participants can reply.</div>}
            <div className="chat-messages">
              {hasOlderMessages && <button type="button" className="chat-load-older" onClick={loadOlderMessages} disabled={loadingOlder}>{loadingOlder ? 'Loading earlier messages…' : 'Load earlier messages'}</button>}
              {loadingMessages && !messages.length && <div className="chat-loading"><RefreshCw size={15} className="chat-spin" /> Loading messages…</div>}
              {!loadingMessages && !messages.length && <div className="chat-empty"><span><MessageCircle size={24} /></span><strong>Start the conversation</strong><small>Messages are shared across the mobile app and web.</small></div>}
              {messages.map(message => <article key={message._id} className={`chat-message ${message.mine ? 'mine' : ''}`}>
                {!message.mine && <small className="chat-message-sender">{roleLabel(message.senderRole)}</small>}
                <div className="chat-message-bubble">
                  {message.replyTo && <div className="chat-reply-quote">{message.replyTo.text || 'Attachment'}</div>}
                  {message.attachment?.fileId && <ChatAttachment threadId={selectedId} attachment={message.attachment} />}
                  {message.text}
                </div>
                <small className="chat-message-time"><Clock3 size={11} />{new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{message.mine && <Check size={12} />}</small>
              </article>)}
              <div ref={bottomRef} />
            </div>
            <form className="chat-compose" onSubmit={sendMessage}>
              <textarea value={draft} onChange={event => setDraft(event.target.value)} placeholder={selectedThread.readOnly ? 'This conversation is read-only for you.' : 'Write a message…'} maxLength={2000} rows={1} disabled={selectedThread.readOnly} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); sendMessage() } }} />
              <div className="chat-compose-footer"><span>{draft.length}/2000 · Enter to send, Shift+Enter for a new line</span><button className="primary-button" type="submit" disabled={!draft.trim() || sending || selectedThread.readOnly}>{sending ? 'Sending…' : <><Send size={15} /> Send</>}</button></div>
            </form>
          </> : <div className="chat-empty chat-empty-main"><span><MessageCircle size={27} /></span><strong>Select a conversation</strong><small>Choose a recent conversation or start one with an approved contact.</small></div>}
        </section>
      </div>
      <div className="chat-sync-note"><RefreshCw size={13} /> Conversations sync automatically with mobile. New mobile messages appear here in a few seconds.{browserAlerts ? '' : ' Enable browser alerts to receive notifications while this page is open in the background.'}{!browserAlerts && typeof Notification === 'undefined' && <span><BellOff size={12} /> Browser notifications are not supported here.</span>}</div>
    </>}
  </section>
}
