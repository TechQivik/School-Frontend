import { useState } from 'react'
import { Download, FileText, ImagePlus, X } from 'lucide-react'

const MAX_FILE_BYTES = 550 * 1024
const MAX_FILES = 8
const toDataUrl = file => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result))
  reader.onerror = () => reject(new Error(`Could not read ${file.name}.`))
  reader.readAsDataURL(file)
})

export default function MediaFilesField({ values, setValues, fieldKey = 'gallery', label = 'Photos', allowPdf = false }) {
  const [error, setError] = useState('')
  const files = values[fieldKey] || []
  const addFiles = async event => {
    const selected = [...(event.target.files || [])]
    event.target.value = ''
    if (!selected.length) return
    if (files.length + selected.length > MAX_FILES) { setError(`Choose up to ${MAX_FILES} files.`); return }
    const maxBytes = selected.find(file => file.size > MAX_FILE_BYTES)
    if (maxBytes) { setError(`${maxBytes.name} is too large. Each file must be 550 KB or smaller.`); return }
    const invalid = selected.find(file => !(file.type.startsWith('image/') && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) && !(allowPdf && file.type === 'application/pdf'))
    if (invalid) { setError(allowPdf ? 'Choose JPG, PNG, WebP, or PDF files.' : 'Choose JPG, PNG, or WebP photos.'); return }
    try {
      const data = await Promise.all(selected.map(toDataUrl))
      setValues(current => ({ ...current, [fieldKey]: [...(current[fieldKey] || []), ...data] }))
      setError('')
    } catch (reason) { setError(reason.message) }
  }
  const remove = index => setValues(current => ({ ...current, [fieldKey]: current[fieldKey].filter((_, itemIndex) => itemIndex !== index) }))

  return <div className="field-label media-files-field">
    <span>{label}</span>
    <label className="secondary-button media-files-add"><ImagePlus size={15} /> Add files
      <input type="file" multiple accept={allowPdf ? 'image/jpeg,image/png,image/webp,application/pdf' : 'image/jpeg,image/png,image/webp'} onChange={addFiles} />
    </label>
    {error && <span className="form-error">{error}</span>}
    {!!files.length && <div className="media-files-grid">{files.map((file, index) => <div className="media-file-item" key={`${index}-${String(file).slice(0, 32)}`}>
      {String(file).startsWith('data:image/') || /\.(png|jpe?g|webp)(\?|$)/i.test(String(file))
        ? <img src={file} alt={`${label} ${index + 1}`} />
        : <a href={file} target="_blank" rel="noreferrer" aria-label={`Open ${label} ${index + 1}`}><FileText size={24} /></a>}
      <button type="button" className="icon-button" title="Remove file" onClick={() => remove(index)}><X size={14} /></button>
    </div>)}</div>}
    {!files.length && <small className="muted-line">No files added. Each file can be up to 550 KB.</small>}
  </div>
}

export function MediaFilesViewer({ values = {}, fieldKey = 'gallery', label = 'Files' }) {
  const files = Array.isArray(values[fieldKey]) ? values[fieldKey] : []
  if (!files.length) return <p className="muted-line">No files attached.</p>
  return <div className="media-files-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))' }}>
    {files.map((entry, index) => {
      const file = String(typeof entry === 'string' ? entry : entry?.url || entry?.dataUrl || '')
      const name = typeof entry === 'string' ? `${label} ${index + 1}` : entry?.fileName || entry?.name || `${label} ${index + 1}`
      const image = file.startsWith('data:image/') || /\.(png|jpe?g|webp)(?:[?#]|$)/i.test(file)
      return <div className="media-file-item" key={`${index}-${file.slice(0, 32)}`} style={{ aspectRatio: 'auto', minHeight: 220, padding: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ width: '100%', minHeight: 150, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
          {image ? <img src={file} alt={name} style={{ width: '100%', height: 180, objectFit: 'contain' }} /> : <FileText size={30} />}
        </div>
        <strong style={{ maxWidth: '100%', overflowWrap: 'anywhere', textAlign: 'center' }}>{name}</strong>
        <div style={{ display: 'flex', gap: 6 }}>
          {file && <><a className="secondary-button" href={file} target="_blank" rel="noreferrer" aria-label={`View ${name}`}>View</a>
            <a className="secondary-button" href={file} download={name} aria-label={`Download ${name}`}><Download size={14} /> Download</a></>}
        </div>
      </div>
    })}
  </div>
}

const PORTFOLIO_CATEGORIES = {
  EXTRA_CURRICULAR: 'Extra-curricular',
  CERTIFICATE: 'Certificate',
  ACADEMIC: 'Academic',
  AWARD: 'Award',
  OTHER: 'Other',
}

export function PortfolioDetailsViewer({ values = {}, lookups = {} }) {
  const studentId = String(values.studentId?._id || values.studentId || '')
  const classId = String(values.classId?._id || values.classId || '')
  const student = (lookups['students-all'] || []).find(item => String(item._id) === studentId)
  const classroom = (lookups.classes || []).find(item => String(item._id) === classId)
  const className = classroom ? [classroom.name, classroom.section].filter(Boolean).join(' - ') : ''
  const date = values.date && !Number.isNaN(new Date(values.date).getTime())
    ? new Date(values.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    : ''
  const details = [
    ['Achievement title', values.title],
    ['Student', student ? `${student.name} (${student.admissionNo})` : ''],
    ['Class', className],
    ['Achievement type', PORTFOLIO_CATEGORIES[values.category] || values.category],
    ['Date', date],
    ['Other participating school', values.participatingSchool],
    ['Details', values.description],
  ]

  return <div className="portfolio-details-view">
    <dl>{details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl>
    <MediaFilesViewer values={values} fieldKey="mediaUrls" label="Attachment" />
  </div>
}