import { useState } from 'react'
import { Download, Eye, FileText } from 'lucide-react'
import { downloadFile, viewFile } from '../../api/client'

/** Staff list → Certificates: every uploaded experience / previous-institution certificate with View and Download. */
export default function StaffCertificatesPanel({ values }) {
  const [error, setError] = useState('')
  const list = values.certificates || []
  const path = c => `/school/teachers/${values.teacherId}/certificates/${c.certificateId}/file`
  if (!list.length) return <p className="muted-line">No certificates have been uploaded for this staff member.</p>
  return <div className="field-label">
    {error && <span style={{ color: '#c65353', fontSize: 12 }}>{error}</span>}
    {list.map((c, i) => <div key={c.certificateId || i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', border: '1px solid #e6e9f2', borderRadius: 9 }}>
      <FileText size={18} />
      <span style={{ flex: 1, minWidth: 0 }}><strong>{c.name || c.fileName || 'Certificate'}</strong>
        <small style={{ display: 'block', color: '#64748b' }}>{[c.institution, c.year, c.fileName].filter(Boolean).join(' · ')}</small></span>
      <button type="button" className="secondary-button" onClick={() => viewFile(path(c)).catch(e => setError(e.message))}><Eye size={15} /> View</button>
      <button type="button" className="secondary-button" onClick={() => downloadFile(path(c), c.fileName || 'certificate').catch(e => setError(e.message))}><Download size={15} /> Download</button>
    </div>)}
  </div>
}
