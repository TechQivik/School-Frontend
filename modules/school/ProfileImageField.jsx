import { useRef, useState } from 'react'

const MAX_BYTES = 200 * 1024
const TYPES = new Set(['image/png', 'image/jpeg'])

export default function ProfileImageField({ values, setValues }) {
  const [error, setError] = useState('')
  const inputRef = useRef(null)
  const image = values.photoUrl || ''

  const chooseImage = event => {
    const file = event.target.files?.[0]
    event.target.value = ''
    setError('')
    if (!file) return
    if (!TYPES.has(file.type)) return setError('Choose a PNG, JPG, or JPEG image.')
    if (file.size > MAX_BYTES) return setError('The profile image must be 200 KB or smaller.')
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') return setError('Could not read the selected image.')
      setValues(current => ({ ...current, photoUrl: reader.result }))
    }
    reader.onerror = () => setError('Could not read the selected image.')
    reader.readAsDataURL(file)
  }

  return <div className="field-label">
    <span>Profile image (PNG, JPG, or JPEG · max 200 KB)</span>
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      {image
        ? <img src={image} alt="Profile preview" style={{ width: 68, height: 68, borderRadius: '50%', objectFit: 'cover', border: '1px solid #dbe4f2' }} />
        : <div aria-label="No profile image selected" style={{ width: 68, height: 68, borderRadius: '50%', background: '#f1f5f9', border: '1px solid #dbe4f2' }} />}
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="secondary-button" onClick={() => inputRef.current?.click()}>{image ? 'Change image' : 'Choose image'}</button>
        {image && <button type="button" className="secondary-button" onClick={() => setValues(current => ({ ...current, photoUrl: null }))}>Remove</button>}
      </div>
    </div>
    <input ref={inputRef} type="file" accept="image/png,image/jpeg,.jpg,.jpeg" onChange={chooseImage} hidden />
    {error && <span role="alert" style={{ color: '#c53030', fontSize: 12 }}>{error}</span>}
  </div>
}
