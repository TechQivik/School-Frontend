import { useEffect, useRef, useState } from 'react'
import { Sparkles, Upload, Save, RefreshCw, Trash2 } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, OkBox } from '../../../components/common/ui'
import { api } from '../../../api/client'
import { logoColors, logoToJpeg } from '../../../lib/logoTools'

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1'
const LAYOUTS = [['modern', 'Modern', 'Coloured band at the top'], ['classic', 'Classic', 'Centred logo, traditional'], ['minimal', 'Minimal', 'Clean, lots of white space']]

/** School Admin: report card design. Upload the logo → AI suggests a design from its colours → change anything → preview → save. */
export default function ReportCardDesignPage() {
  const [d, setD] = useState(null), [saved, setSaved] = useState(false), [colors, setColors] = useState([]), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(''), [preview, setPreview] = useState(''), [dirty, setDirty] = useState(false)
  const fileRef = useRef(null), timer = useRef(null)
  useEffect(() => { api('/school/report-card/design').then(r => { setD(r.data.design); setSaved(r.data.saved); if (r.data.design.logo) logoColors(r.data.design.logo).then(setColors).catch(() => {}) }).catch(e => setErr(e.message)) }, [])
  // live preview (debounced)
  useEffect(() => {
    if (!d) return
    clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(BASE + '/school/report-card/preview', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ design: d }) })
        if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Preview failed')
        const url = URL.createObjectURL(await res.blob()); setPreview(old => { if (old) URL.revokeObjectURL(old); return url })
      } catch (e) { setErr(e.message) }
    }, 600)
    return () => clearTimeout(timer.current)
  }, [d])
  const set = patch => { setD(x => ({ ...x, ...patch })); setDirty(true); setOk('') }
  async function pickLogo(e) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    setErr(''); setBusy('logo')
    try {
      const logo = await logoToJpeg(f); const cs = await logoColors(logo)
      setColors(cs); set({ logo })
      if (!saved) await suggest(cs, logo)   // first time: let the AI propose the whole design
    } catch (x) { setErr(x.message) } finally { setBusy('') }
  }
  async function suggest(cs = colors, logo = d.logo) {
    setBusy('ai'); setErr('')
    try {
      const r = await api('/school/report-card/design/suggest', { method: 'POST', body: { logoColors: cs } })
      setD(x => ({ ...x, ...r.data.design, logo })); setDirty(true)
      setOk(r.data.ai ? `Qivi suggested a design: ${r.data.design.aiReason}` : 'Design made from your logo colours (AI not available right now).')
    } catch (x) { setErr(x.message) } finally { setBusy('') }
  }
  async function save() {
    setBusy('save'); setErr('')
    try { const r = await api('/school/report-card/design', { method: 'PUT', body: d }); setOk(r.message); setSaved(true); setDirty(false) } catch (x) { setErr(x.message) } finally { setBusy('') }
  }
  if (!d) return <><PageHeader title="Report card design" /><ErrorBox msg={err} /></>
  const sig = [...(d.signatures || []), '', '', '', ''].slice(0, 4)
  return <>
    <PageHeader exportable={false} title="Report card design" description="Upload your school logo – Qivi AI suggests a design from its colours. Change anything, check the preview, then save."
      action={<><button className="secondary-button" disabled={!!busy} onClick={() => suggest()}><Sparkles size={16} /> {busy === 'ai' ? 'Designing…' : 'Suggest with AI'}</button>
        <button className="primary-button" disabled={!!busy || !dirty} onClick={save}><Save size={16} /> {busy === 'save' ? 'Saving…' : 'Save design'}</button></>} />
    <ErrorBox msg={err} /><OkBox msg={ok} />
    <div className="design-grid">
      <section className="panel design-form">
        <div className="field-label">School logo</div>
        <div className="logo-row">
          <div className="logo-box">{d.logo ? <img src={d.logo} alt="School logo" /> : <span>No logo</span>}</div>
          <div>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pickLogo} />
            <button className="secondary-button" onClick={() => fileRef.current.click()} disabled={!!busy}><Upload size={16} /> {busy === 'logo' ? 'Reading…' : d.logo ? 'Change logo' : 'Upload logo'}</button>
            {d.logo && <button className="secondary-button" style={{ marginLeft: 8 }} onClick={() => { set({ logo: '' }); setColors([]) }}><Trash2 size={16} /> Remove</button>}
            {!!colors.length && <div className="swatches">Logo colours: {colors.map(c => <button key={c} title={`Use ${c}`} style={{ background: c }} onClick={() => set({ primaryColor: c })} />)}</div>}
          </div>
        </div>
        {d.aiReason && <div className="ai-note"><Sparkles size={14} /> {d.aiReason}</div>}
        <div className="field-label">Layout</div>
        <div className="layout-cards">{LAYOUTS.map(([k, t, s]) => <button key={k} className={d.layout === k ? 'on' : ''} onClick={() => set({ layout: k })}><b>{t}</b><small>{s}</small></button>)}</div>
        <div className="two-col">
          <label><span className="field-label">Main colour</span><div className="color-field"><input type="color" value={d.primaryColor} onChange={e => set({ primaryColor: e.target.value })} /><input className="plain-input" value={d.primaryColor} onChange={e => set({ primaryColor: e.target.value })} /></div></label>
          <label><span className="field-label">Accent colour</span><div className="color-field"><input type="color" value={d.accentColor} onChange={e => set({ accentColor: e.target.value })} /><input className="plain-input" value={d.accentColor} onChange={e => set({ accentColor: e.target.value })} /></div></label>
          <label><span className="field-label">Title</span><input className="plain-input" maxLength={40} value={d.title} onChange={e => set({ title: e.target.value })} /></label>
          <label><span className="field-label">Line under school name</span><input className="plain-input" maxLength={90} value={d.subtitle} placeholder="Motto or address" onChange={e => set({ subtitle: e.target.value })} /></label>
          <label><span className="field-label">Remarks heading</span><input className="plain-input" maxLength={40} value={d.remarksLabel} onChange={e => set({ remarksLabel: e.target.value })} /></label>
          <label><span className="field-label">Footer note</span><input className="plain-input" maxLength={110} value={d.footerNote} onChange={e => set({ footerNote: e.target.value })} /></label>
        </div>
        <div className="field-label">Show on the report card</div>
        <div className="toggles">{[['showRank', 'Rank'], ['showAttendance', 'Attendance'], ['showRemarks', 'Teacher remarks'], ['showGradeScale', 'Grading scale']].map(([k, l]) => <label key={k}><input type="checkbox" checked={!!d[k]} onChange={e => set({ [k]: e.target.checked })} /> {l}</label>)}</div>
        <div className="field-label">Signatures (up to 4)</div>
        <div className="two-col">{sig.map((s, i) => <input key={i} className="plain-input" maxLength={24} value={s} placeholder={`Signature ${i + 1}`} onChange={e => { const n = [...sig]; n[i] = e.target.value; set({ signatures: n.filter(Boolean) }) }} />)}</div>
      </section>
      <section className="panel design-preview">
        <div className="panel-heading"><div><h3>Preview</h3><p>Sample student – your real report cards use this design.</p></div>{preview && <a className="secondary-button" href={preview} target="_blank" rel="noreferrer"><RefreshCw size={14} /> Open</a>}</div>
        {preview ? <iframe title="Report card preview" src={preview + '#toolbar=0&view=FitH'} /> : <div className="empty-state">Preparing preview…</div>}
      </section>
    </div>
  </>
}
