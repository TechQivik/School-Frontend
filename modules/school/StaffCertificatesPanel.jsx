import { useState } from 'react'
import { Download, Eye, FileText } from 'lucide-react'
import { downloadFile, viewFile } from '../../api/client'

/** Staff list → Certificates: every uploaded experience / previous-institution certificate with View and Download. */
export default function StaffCertificatesPanel({ values }) {
  const [error, setError] = useState('')
  const list = values.certificates || []
  const path = certificate => certificate.certificateId
    ? `/school/teachers/${values.teacherId}/certificates/${certificate.certificateId}/file`
    : certificate.documentUrl || ''
  const openDocument = async certificate => {
    try {
      const documentPath = path(certificate)
      if (documentPath.startsWith('/school/')) await viewFile(documentPath)
      else if (documentPath) window.open(documentPath, '_blank', 'noopener,noreferrer')
      else throw new Error('This certificate does not have a document attached.')
      setError('')
    } catch (e) { setError(e.message) }
  }
  const downloadDocument = async certificate => {
    try {
      const documentPath = path(certificate)
      if (!documentPath) throw new Error('This certificate does not have a document attached.')
      if (documentPath.startsWith('/school/')) await downloadFile(documentPath, certificate.fileName || 'certificate')
      else {
        const link = document.createElement('a')
        link.href = documentPath
        link.download = certificate.fileName || 'certificate'
        link.click()
      }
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
        ? <><button type="button" className="secondary-button" onClick={() => openDocument(c)}><Eye size={15} /> View</button>
          <button type="button" className="secondary-button" onClick={() => downloadDocument(c)}><Download size={15} /> Download</button></>
        : <small style={{ color: '#9a6b22' }}>No file attached</small>}
    </div>)}
  </div>
}
