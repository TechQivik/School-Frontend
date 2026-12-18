import { useState } from 'react'

// Shows a login page address with a Copy button, so it can be sent to teachers.
export default function LoginLink({ path = '/teacher/login', label = 'Teacher login page' }) {
  const url = `${window.location.origin}${path}`
  const [copied, setCopied] = useState(false)
  const copy = async () => { try { await navigator.clipboard.writeText(url) } catch { /* ignore */ } setCopied(true); setTimeout(() => setCopied(false), 1800) }
  return <div className="module-note" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
    <div><strong>{label}</strong><span>Teaching staff sign in here with the email and password you create: <a href={url} target="_blank" rel="noreferrer">{url}</a></span></div>
    <button type="button" className="secondary-button" onClick={copy}>{copied ? 'Copied ✓' : 'Copy link'}</button>
  </div>
}
