import { useEffect, useState } from 'react'
import { api } from '../../api/client'

const DEFAULTS = { accentColor: '#1d63ed', borderColor: '#b48214', classTeacherLabel: 'Class Teacher', principalLabel: 'Principal', footerText: 'This is a computer generated certificate.' }

export default function CertificateDesignField({ values, setValues }) {
  const [loading, setLoading] = useState(!values.design)
  const [error, setError] = useState('')
  useEffect(() => {
    if (values.design) return
    let active = true
    api('/school/certificates/design')
      .then(response => active && setValues(current => ({ ...current, design: { ...DEFAULTS, ...response.data.design } })))
      .catch(reason => active && setError(reason.message))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [setValues, values.design])
  const design = { ...DEFAULTS, ...(values.design || {}) }
  const update = (key, value) => setValues(current => ({ ...current, design: { ...DEFAULTS, ...(current.design || {}), [key]: value } }))
  return <div className="field-label certificate-design-editor">
    {error && <span className="form-error">{error}</span>}
    {loading && <span className="muted-line">Loading saved design…</span>}
    <div className="certificate-design-colors">
      <label className="field-label">Accent colour<input className="plain-input" type="color" value={design.accentColor} onChange={event => update('accentColor', event.target.value)} /></label>
      <label className="field-label">Border colour<input className="plain-input" type="color" value={design.borderColor} onChange={event => update('borderColor', event.target.value)} /></label>
    </div>
    <label className="field-label">Class teacher signature<input className="plain-input" maxLength={40} value={design.classTeacherLabel} onChange={event => update('classTeacherLabel', event.target.value)} /></label>
    <label className="field-label">Principal signature<input className="plain-input" maxLength={40} value={design.principalLabel} onChange={event => update('principalLabel', event.target.value)} /></label>
    <label className="field-label">Footer<textarea className="plain-input" maxLength={120} rows={2} value={design.footerText} onChange={event => update('footerText', event.target.value)} /></label>
    <div style={{ border: `2px solid ${design.accentColor}`, outline: `1px solid ${design.borderColor}`, padding: 16, textAlign: 'center', borderRadius: 4 }}>
      <strong style={{ color: design.accentColor }}>School certificate</strong>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22, fontSize: 11 }}><span>{design.classTeacherLabel}</span><span>{design.principalLabel}</span></div>
      <small style={{ display: 'block', marginTop: 12 }}>{design.footerText}</small>
    </div>
  </div>
}