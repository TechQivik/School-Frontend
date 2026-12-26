// Website builder AI: write a section, build a page, suggest a template.
import { useState } from 'react'
import { RefreshCw, Sparkles, Wand2 } from 'lucide-react'
import { api } from '../../../api/client'
import { Modal } from '../../../components/common/ui'
import SiteRenderer from '../SiteRenderer'

const CHIPS = { section: ['Make it shorter', 'More formal', 'Warmer, for parents of young children', 'Highlight sports and activities', 'Add more items'], page: ['For parents choosing a school', 'Highlight safety and care', 'Include a FAQ', 'Short and simple'] }
const Lang = ({ v, set }) => <label className="wsa-field"><span className="wsa-flabel">Language</span><select className="plain-input" value={v} onChange={e => set(e.target.value)}><option value="en">English</option><option value="ta">Tamil</option><option value="both">English + Tamil</option></select></label>
function About({ v, set }) {
  const [open, setOpen] = useState(!v)
  return <div className="wsa-field"><button type="button" className="link-button" style={{ justifySelf: 'start' }} onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Edit'} "About your school" (the AI uses this)</button>
    {open && <textarea className="plain-input" rows={3} value={v} onChange={e => set(e.target.value)} placeholder="e.g. CBSE school in Tambaram since 1998, LKG to Class 12, smart classes, big playground, 20 school buses, strong in sports and music." />}</div>
}
const Usage = ({ u, ai }) => <p className="muted-line" style={{ margin: 0 }}>{ai === false ? 'AI is busy now – showing a simple suggestion you can edit. ' : ''}{u?.used ? `AI used today: ${u.used}` : ''}</p>

export function AiSectionDialog({ section, compName, pageTitle, site, code, about0, onApply, onClose }) {
  const [instruction, setInstruction] = useState(''), [language, setLanguage] = useState('en'), [about, setAbout] = useState(about0 || '')
  const [res, setRes] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const run = async () => {
    setBusy(true); setErr('')
    try { const r = await api('/school/website/ai/section', { method: 'POST', body: { component: section.component, style: section.style, current: section.content, instruction, language, pageTitle, about } }); setRes(r.data) }
    catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return <Modal title={<><Sparkles size={18} /> Write with AI – {compName}</>} subtitle="The AI writes the words; your photos and links stay as they are." onClose={onClose} wide>
    <div className="wsa-fields" data-testid="ai-section">
      <label className="wsa-field"><span className="wsa-flabel">What should it say? (optional)</span><textarea className="plain-input" rows={2} value={instruction} onChange={e => setInstruction(e.target.value)} placeholder="e.g. Our new hostel with separate blocks for boys and girls" /></label>
      <div className="wsa-aichips">{CHIPS.section.map(c => <button key={c} type="button" onClick={() => setInstruction(c)}>{c}</button>)}</div>
      <div className="wsa-row2"><Lang v={language} set={setLanguage} /><div /></div>
      <About v={about} set={setAbout} />
      <button className="primary-button" disabled={busy} onClick={run} data-testid="ai-run">{busy ? 'Writing…' : res ? <><RefreshCw size={14} /> Try again</> : <><Wand2 size={15} /> Write it</>}</button>
      {err && <p className="form-error">{err}</p>}
      {res && <>
        <Usage u={res.usage} ai={res.ai} />
        <div className="wsa-ai-preview"><SiteRenderer site={site} page={{ layout: 'FULL', sections: [{ ...section, content: res.content }] }} code={code} editor /></div>
        <div style={{ display: 'flex', gap: 8 }}><button className="primary-button" data-testid="ai-apply" onClick={() => onApply(res.content)}>Use this</button><button className="secondary-button" onClick={onClose}>Cancel</button></div>
      </>}
    </div>
  </Modal>
}

export function AiPageDialog({ page, site, code, catalog, about0, onApply, onClose }) {
  const [purpose, setPurpose] = useState(page.isHome ? 'Home page of our school' : page.title), [instruction, setInstruction] = useState(''), [language, setLanguage] = useState('en'), [about, setAbout] = useState(about0 || '')
  const [res, setRes] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const run = async () => { setBusy(true); setErr(''); try { const r = await api('/school/website/ai/page', { method: 'POST', body: { purpose, instruction, language, about } }); setRes(r.data) } catch (e) { setErr(e.message) } finally { setBusy(false) } }
  return <Modal title={<><Sparkles size={18} /> Build this page with AI</>} subtitle="The AI plans the sections, picks layouts and writes the words. Check it, then replace your page or add it below." onClose={onClose} wide>
    <div className="wsa-fields" data-testid="ai-page">
      <label className="wsa-field"><span className="wsa-flabel">What is this page for?</span><input className="plain-input" value={purpose} onChange={e => setPurpose(e.target.value)} placeholder="e.g. Hostel facilities, Admissions 2027-28, Sports" /></label>
      <label className="wsa-field"><span className="wsa-flabel">Anything special to include? (optional)</span><textarea className="plain-input" rows={2} value={instruction} onChange={e => setInstruction(e.target.value)} /></label>
      <div className="wsa-aichips">{CHIPS.page.map(c => <button key={c} type="button" onClick={() => setInstruction(c)}>{c}</button>)}</div>
      <div className="wsa-row2"><Lang v={language} set={setLanguage} /><div /></div>
      <About v={about} set={setAbout} />
      <button className="primary-button" disabled={busy || !purpose.trim()} onClick={run} data-testid="ai-run">{busy ? 'Planning the page…' : res ? <><RefreshCw size={14} /> Try again</> : <><Wand2 size={15} /> Build page</>}</button>
      {err && <p className="form-error">{err}</p>}
      {res && <>
        <Usage u={res.usage} ai={res.ai} />
        <ol className="wsa-ai-plan">{res.sections.map(s => <li key={s.id}><b>{catalog.components[s.component]?.name}</b> · {catalog.components[s.component]?.styles.find(x => x.code === s.style)?.name || s.style}{s.content?.title ? ` – “${s.content.title}”` : ''}</li>)}</ol>
        <div className="wsa-ai-preview tall"><SiteRenderer site={site} page={{ layout: 'FULL', sections: res.sections }} code={code} editor /></div>
        <p className="muted-line">Sample photos are used where needed – replace them with your own school photos.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="primary-button" data-testid="ai-replace" onClick={() => onApply(res, 'replace')}>Replace page content</button><button className="secondary-button" data-testid="ai-append" onClick={() => onApply(res, 'append')}>Add below my sections</button><button className="secondary-button" onClick={onClose}>Cancel</button></div>
      </>}
    </div>
  </Modal>
}

export function AiTemplateSuggest({ about0, onPreview, onUse, Thumb }) {
  const [instruction, setInstruction] = useState(''), [about, setAbout] = useState(about0 || ''), [res, setRes] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const run = async () => { setBusy(true); setErr(''); try { const r = await api('/school/website/ai/template', { method: 'POST', body: { instruction, about } }); setRes(r.data) } catch (e) { setErr(e.message) } finally { setBusy(false) } }
  return <section className="panel wsa-ai-panel" data-testid="ai-template">
    <h3><Sparkles size={17} /> Not sure which design? Ask AI</h3>
    <div className="wsa-row2"><label className="wsa-field"><span className="wsa-flabel">Describe your school</span><textarea className="plain-input" rows={3} value={about} onChange={e => setAbout(e.target.value)} placeholder="e.g. Play school and primary, very colourful, young parents" /></label>
      <label className="wsa-field"><span className="wsa-flabel">The look you want (optional)</span><textarea className="plain-input" rows={3} value={instruction} onChange={e => setInstruction(e.target.value)} placeholder="e.g. traditional, our colours are maroon and gold" /></label></div>
    <button className="primary-button" disabled={busy} onClick={run} data-testid="ai-run" style={{ justifySelf: 'start' }}>{busy ? 'Thinking…' : <><Wand2 size={15} /> Suggest templates</>}</button>
    {err && <p className="form-error">{err}</p>}
    {res && <><Usage u={res.usage} ai={res.ai} /><div className="wsa-tgrid" style={{ marginTop: 10 }}>{res.suggestions.map((t, i) => { const tt = { ...t, theme: { ...t.theme, ...(t.primary ? { primary: t.primary } : {}), ...(t.accent ? { accent: t.accent } : {}) } }
      return <div key={t.code} className="wsa-tcard"><button type="button" className="wsa-tprev" onClick={() => onPreview(tt)}><Thumb t={tt} /></button><div className="wsa-tinfo"><b>{i + 1}. {t.name}</b>{t.tier === 'PREMIUM' && <span className="wsa-chip PREMIUM">Premium</span>}<p>{t.why}</p>
        {(t.primary || t.accent) && <p className="muted-line">AI colours: {[t.primary, t.accent].filter(Boolean).map(c => <i key={c} className="wsa-dot" style={{ background: c }} />)}</p>}
        {t.locked ? <p className="wsa-locked">{t.locked}</p> : <div className="wsa-tbtns"><button className="secondary-button" onClick={() => onPreview(tt)}>Preview</button><button className="primary-button" data-testid="ai-use-template" onClick={() => onUse(t)}>Use this look</button></div>}</div></div> })}</div></>}
  </section>
}
