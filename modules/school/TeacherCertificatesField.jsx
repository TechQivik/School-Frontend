import { useState } from 'react'
import { Download, ExternalLink, FileText, Trash2, Upload } from 'lucide-react'
import { api, downloadFile, viewFile } from '../../api/client'

const MAX_FILE_BYTES = 4 * 1024 * 1024
const ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png']

async function fileAsBase64(file) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }
  return btoa(binary)
}

export default function TeacherCertificatesField({ values, setValues }) {
  const [name, setName] = useState('')
  const [institution, setInstitution] = useState('')
  const [year, setYear] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const stored = values.previousInstitutionCertificates || []
  const pending = values.teacherCertificates || []

  const attachFile = async event => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!ACCEPTED_TYPES.includes(file.type)) { setError('Choose a PDF, JPG, or PNG certificate.'); return }
    if (file.size > MAX_FILE_BYTES) { setError('Each certificate must be 4 MB or smaller.'); return }
    if (!name.trim()) { setError('Enter the certificate name before selecting a file.'); return }
    setBusy(true)
    setError('')
    try {
      const certificate = {
        name: name.trim(),
        institution: institution.trim(),
        year: year ? Number(year) : undefined,
        fileName: file.name,
        contentType: file.type,
        fileBase64: await fileAsBase64(file),
      }
      if (values._id) {
        const response = await api(`/school/teachers/${values._id}/certificates`, { method: 'POST', body: certificate })
        setValues(current => ({ ...current, previousInstitutionCertificates: response.data.teacher.previousInstitutionCertificates || [] }))
      } else {
        setValues(current => ({ ...current, teacherCertificates: [...(current.teacherCertificates || []), certificate] }))
      }
      setName('')
      setInstitution('')
      setYear('')
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  const remove = async (certificate, index, isPending) => {
    if (isPending) {
      setValues(current => ({ ...current, teacherCertificates: (current.teacherCertificates || []).filter((_, itemIndex) => itemIndex !== index) }))
      return
    }
    setBusy(true)
    setError('')
    try {
      const certificateId = certificate.certificateId || `legacy-${index}`
      const response = await api(`/school/teachers/${values._id}/certificates/${certificateId}`, { method: 'DELETE' })
      setValues(current => ({ ...current, previousInstitutionCertificates: response.data.teacher.previousInstitutionCertificates || [] }))
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  const documentPath = certificate => certificate.certificateId && values._id
    ? `/school/teachers/${values._id}/certificates/${certificate.certificateId}/file`
    : certificate.documentUrl || ''
  const openDocument = async certificate => {
    try {
      const path = documentPath(certificate)
      if (path.startsWith('/school/')) await viewFile(path)
      else if (path) window.open(path, '_blank', 'noopener,noreferrer')
      else throw new Error('This certificate does not have a document attached.')
    } catch (e) { setError(e.message) }
  }
  const downloadDocument = async certificate => {
    try {
      const path = documentPath(certificate)
      if (!path) throw new Error('This certificate does not have a document attached.')
      if (!path.startsWith('/school/')) {
        const link = document.createElement('a'); link.href = path; link.download = certificate.fileName || 'certificate'; link.click()
        return
      }
      await downloadFile(path, certificate.fileName || 'certificate')
    } catch (e) { setError(e.message) }
  }

  return <div className="field-label teacher-certificates">
    <span>Previous institution certificates</span>
    <div className="teacher-certificate-upload">
      <div className="teacher-certificate-fields">
        <label className="field-label"><span>Certificate name</span><input className="plain-input" value={name} onChange={event => setName(event.target.value)} placeholder="Experience certificate" /></label>
        <label className="field-label"><span>Institution</span><input className="plain-input" value={institution} onChange={event => setInstitution(event.target.value)} placeholder="Previous school" /></label>
        <label className="field-label"><span>Year</span><input className="plain-input" type="number" min="1900" max="2100" value={year} onChange={event => setYear(event.target.value)} placeholder="Year" /></label>
      </div>
      <label className="secondary-button teacher-certificate-select" aria-disabled={busy || !name.trim()}>
        <Upload size={15} /> {busy ? 'Uploading…' : values._id ? 'Upload certificate' : 'Choose certificate'}
        <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" disabled={busy || !name.trim()} onChange={attachFile} />
      </label>
      {!values._id && <small className="muted-line">Files will be saved with the teacher record. PDF, JPG, or PNG; maximum 4 MB per file.</small>}
    </div>
    {error && <span className="form-error">{error}</span>}
    {!!stored.length && <div className="teacher-certificate-list">
      {stored.map((certificate, index) => <div className="teacher-certificate-item" key={certificate.certificateId || `${certificate.name}-${index}`}>
        <span className="teacher-certificate-icon"><FileText size={17} /></span>
        <span className="teacher-certificate-copy"><strong>{certificate.name || certificate.fileName || 'Certificate'}</strong><small>{[certificate.institution, certificate.year, certificate.fileName].filter(Boolean).join(' · ') || 'Uploaded certificate'}</small></span>
        <button type="button" className="secondary-button" onClick={() => openDocument(certificate)}><ExternalLink size={14} /> View</button>
        <button type="button" className="secondary-button" onClick={() => downloadDocument(certificate)}><Download size={14} /> Download</button>
        {values._id && <button type="button" className="icon-button" disabled={busy} title="Remove certificate" onClick={() => remove(certificate, index, false)}><Trash2 size={15} /></button>}
      </div>)}
    </div>}
    {!!pending.length && <div className="teacher-certificate-list">
      {pending.map((certificate, index) => <div className="teacher-certificate-item" key={`${certificate.fileName}-${index}`}>
        <span className="teacher-certificate-icon"><FileText size={17} /></span>
        <span className="teacher-certificate-copy"><strong>{certificate.name}</strong><small>{[certificate.institution, certificate.year, certificate.fileName].filter(Boolean).join(' · ')}</small></span>
        <button type="button" className="icon-button" title="Remove selected file" onClick={() => remove(certificate, index, true)}><Trash2 size={15} /></button>
      </div>)}
    </div>}
    {!stored.length && !pending.length && <small className="muted-line">No certificates attached yet.</small>}
  </div>
}
