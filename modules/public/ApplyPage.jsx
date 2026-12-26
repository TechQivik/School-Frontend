// Public online admission form: /apply/<SCHOOL CODE>. No login needed.
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../../api/client'

const EMPTY = { applicantName: '', dob: '', gender: '', appliedClass: '', motherName: '', fatherName: '', parentName: '', parentOccupation: '', phone: '', email: '', address: '', previousSchool: '', apaarId: '', remarks: '', website: '', photoUrl: '' }

export default function ApplyPage() {
  const { code } = useParams()
  const [info, setInfo] = useState(null), [err, setErr] = useState(''), [v, setV] = useState(EMPTY), [consent, setConsent] = useState(false)
  const [policy, setPolicy] = useState(''), [show, setShow] = useState(false), [busy, setBusy] = useState(false), [done, setDone] = useState(''), [formErr, setFormErr] = useState('')
  useEffect(() => {
    api(`/public/admission/${code}`).then(r => setInfo(r.data)).catch(e => setErr(e.message))
    api(`/public/privacy/${code}`).then(r => setPolicy(r.data.text)).catch(() => {})
  }, [code])
  const set = k => e => setV(o => ({ ...o, [k]: e.target.value }))
  const photo = e => {
    const f = e.target.files?.[0]; if (!f) return
    const img = new Image(), url = URL.createObjectURL(f)
    img.onload = () => { const c = document.createElement('canvas'), s = Math.min(1, 480 / Math.max(img.width, img.height)); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); setV(o => ({ ...o, photoUrl: c.toDataURL('image/jpeg', 0.8) })); URL.revokeObjectURL(url) }
    img.src = url
  }
  const submit = async e => {
    e.preventDefault(); setFormErr('')
    if (!consent) { setFormErr('Please read and accept the privacy notice.'); return }
    setBusy(true)
    try { const r = await api(`/public/admission/${code}`, { method: 'POST', body: { ...v, parentName: v.parentName || v.fatherName || v.motherName, consent: true } }); setDone(r.message); window.scrollTo(0, 0) }
    catch (x) { setFormErr(x.message) } finally { setBusy(false) }
  }
  if (err) return <div className="pub-wrap"><div className="pub-card"><h2>Online admission</h2><p className="form-error">{err}</p></div></div>
  if (!info) return <div className="pub-wrap"><p className="muted-line">Loading…</p></div>
  return <div className="pub-wrap">
    <div className="pub-card">
      <header className="pub-head">{info.logoUrl && <img src={info.logoUrl} alt="" />}<div><h1>{info.schoolName}</h1><p>{info.address}{info.phone ? ` · ${info.phone}` : ''}</p></div></header>
      <h2>Admission application</h2>
      {info.note && <p className="pub-note">{info.note}</p>}
      {done ? <div className="pub-done" data-testid="apply-done"><b>✓ {done}</b><p>Please keep the application number for future contact.</p></div> :
      <form onSubmit={submit} data-testid="apply-form">
        <h3>Child details</h3>
        <div className="pub-grid">
          <label>Child's full name *<input required value={v.applicantName} onChange={set('applicantName')} /></label>
          <label>Date of birth *<input required type="date" value={v.dob} onChange={set('dob')} max={new Date().toISOString().slice(0, 10)} /></label>
          <label>Gender *<select required value={v.gender} onChange={set('gender')}><option value="">Choose</option><option value="MALE">Boy</option><option value="FEMALE">Girl</option><option value="OTHER">Other</option></select></label>
          <label>Class applying for *<select required value={v.appliedClass} onChange={set('appliedClass')}><option value="">Choose</option>{info.classes.map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Previous school<input value={v.previousSchool} onChange={set('previousSchool')} /></label>
          <label>APAAR ID (if available)<input inputMode="numeric" maxLength={14} value={v.apaarId} onChange={set('apaarId')} placeholder="12 digits" /></label>
          <label>Child photo (optional)<input type="file" accept="image/*" onChange={photo} /></label>
          {v.photoUrl && <img src={v.photoUrl} alt="" className="pub-photo" />}
        </div>
        <h3>Parent details</h3>
        <div className="pub-grid">
          <label>Father's name<input value={v.fatherName} onChange={set('fatherName')} /></label>
          <label>Mother's name<input value={v.motherName} onChange={set('motherName')} /></label>
          <label>Guardian / contact person *<input required value={v.parentName} onChange={set('parentName')} placeholder="Name of the person we should call" /></label>
          <label>Occupation<input value={v.parentOccupation} onChange={set('parentOccupation')} /></label>
          <label>Mobile number *<input required inputMode="tel" value={v.phone} onChange={set('phone')} placeholder="10-digit mobile" /></label>
          <label>E-mail<input type="email" value={v.email} onChange={set('email')} /></label>
        </div>
        <label className="pub-full">Address<textarea rows={2} value={v.address} onChange={set('address')} /></label>
        <label className="pub-full">Anything else (transport needed, siblings in school…)<textarea rows={2} value={v.remarks} onChange={set('remarks')} /></label>
        <input className="pub-hp" tabIndex={-1} autoComplete="off" value={v.website} onChange={set('website')} aria-hidden="true" />
        <div className="pub-consent">
          <label><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} data-testid="apply-consent" /> I am the parent / guardian. I agree that {info.schoolName} may use these details to process this admission, as explained in the <button type="button" className="link-button" onClick={() => setShow(s => !s)}>privacy notice</button> (Digital Personal Data Protection Act, 2023).</label>
          {show && <pre className="fs-policy">{policy}</pre>}
        </div>
        {formErr && <p className="form-error">{formErr}</p>}
        <button className="primary-button" disabled={busy} style={{ width: '100%', height: 46, marginTop: 10 }}>{busy ? 'Sending…' : 'Submit application'}</button>
      </form>}
    </div>
  </div>
}
