import { useState } from 'react'
import { FileText, ImagePlus, X } from 'lucide-react'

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