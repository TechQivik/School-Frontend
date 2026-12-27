import { useState } from 'react'
import { Download, Eye, FileText } from 'lucide-react'
import { API_BASE } from '../../api/client'

/** Staff list → Certificates: every uploaded experience / previous-institution certificate with View and Download. */
export default function StaffCertificatesPanel({ values }) {
  const [error, setError] = useState('')
  const list = values.certificates || []
  // The file is fetched from the server with the login (never by opening a server address in the website itself).
  const path = certificate => {
    if (certificate.certificateId) return `/school/teachers/${values.teacherId}/certificates/${certificate.certificateId}/file`
    const url = String(certificate.documentUrl || '')
    if (url.startsWith('/school/')) return url                            // server address saved without the id (older records)
    const api = url.match(/\/api\/v1(\/school\/.*)$/); if (api) return api[1]
    return url                                                            // data: or https:// address
  }
  const blobOf = async certificate => {
    const p = path(certificate)
    if (!p) throw new Error('This certificate does not have a document attached.')
    if (p.startsWith('/school/')) {
      const res = await fetch(API_BASE + p, { credentials: 'include' })
      if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.message || 'Could not open the certificate.') }
      return res.blob()
    }
    const res = await fetch(p).catch(() => null)   // data: URLs and public links
    if (!res?.ok) throw new Error('Could not open the certificate.')
    return res.blob()
  }
  const fileName = c => { const n = c.fileName || c.name || 'certificate'; return /\.[a-z0-9]{2,4}$/i.test(n) ? n : n + (/pdf/.test(c.contentType || '') ? '.pdf' : /png/.test(c.contentType || '') ? '.png' : /jpe?g/.test(c.contentType || '') ? '.jpg' : '') }
  const openDocument = async certificate => {
    const w = window.open('', '_blank')   // open the tab first so the pop-up blocker allows it
    try {
      const url = URL.createObjectURL(await blobOf(certificate))
      if (w) w.location.href = url; else window.location.href = url
      setTimeout(() => URL.revokeObjectURL(url), 60000)
      setError('')
    } catch (e) { w?.close(); setError(e.message) }
  }
  const downloadDocument = async certificate => {
    try {
      const url = URL.createObjectURL(await blobOf(certificate))
      const link = document.createElement('a'); link.href = url; link.download = fileName(certificate); document.body.appendChild(link); link.click(); link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
      setError('')
    } catch (e) { setError(e.message) }
  }
  if (!list.length) return <p className="muted-line">No certificates have been uploaded for this staff member.</p>
  return <div className="field-label">
    {error && <span style={{ color: '#c65353', fontSize: 12 }}>{error}</span>}
    {list.map((c, i) => <div key={c.certificateId || i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', border: '1px solid #e6e9f2', borderRadius: 9 }}>
      <FileText size={18} />
      <span style={{ flex: 1, minWidth: 0 }}><strong>{c.name || c.fileName || 'Certificate'}</strong>
        <small style={{ display: 'block', color: '#64748b' }}>{[c.institution, c.year, c.fileName].filter(Boolean).join(' · ')}</small></span>
      {path(c)
        ? <><button type="button" className="secondary-button" data-testid="cert-view" onClick={() => openDocument(c)}><Eye size={15} /> View</button>
          <button type="button" className="secondary-button" data-testid="cert-download" onClick={() => downloadDocument(c)}><Download size={15} /> Download</button></>
        : <small style={{ color: '#9a6b22' }}>No file attached</small>}
    </div>)}
  </div>
}
