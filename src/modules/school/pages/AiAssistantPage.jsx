// AI assistant (plan module AI_ASSISTANT): school insights + AI writing tools for the admin and teachers.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, Copy } from 'lucide-react'
import { api } from '../../../api/client'
import PageHeader from '../../../components/common/PageHeader'
import AiInsightsPanel from './AiInsightsPanel'

const TOOLS = [
  ['notice', 'Notice / circular', 'e.g. School closed on Monday for Pongal'],
  ['message', 'Message to a parent', 'e.g. Arun has not submitted homework for 3 days'],
  ['homework', 'Homework', 'e.g. Fractions – adding unlike fractions'],
  ['worksheet', 'Worksheet', 'e.g. Parts of a plant, 10 questions'],
  ['lesson', 'Lesson plan (40 min)', 'e.g. Water cycle'],
  ['remarks', 'Report card remarks', 'e.g. Good in maths, talks a lot in class'],
]

export default function AiAssistantPage() {
  const [tool, setTool] = useState('notice'), [details, setDetails] = useState(''), [subject, setSubject] = useState(''), [level, setLevel] = useState('')
  const [language, setLanguage] = useState('en'), [out, setOut] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [copied, setCopied] = useState(false)
  const run = async () => {
    setBusy(true); setErr(''); setOut(null); setCopied(false)
    try { const r = await api('/school/ai/teacher-tool', { method: 'POST', body: { tool, details, subject, level, language } }); setOut(r.data) }
    catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const t = TOOLS.find(x => x[0] === tool)
  return <>
    <PageHeader title="AI assistant" description="School insights and AI writing help for notices, homework, worksheets, lesson plans and remarks." />
    <AiInsightsPanel />
    <div className="fs-grid">
      <section className="panel" data-testid="ai-tools">
        <h3><Sparkles size={16} /> Write with AI</h3>
        <div className="fs-tabs" style={{ marginTop: 8 }}>{TOOLS.map(([k, l]) => <button key={k} type="button" className={tool === k ? 'on' : ''} onClick={() => { setTool(k); setOut(null) }}>{l}</button>)}</div>
        <label className="field-label"><span>What do you need?</span><textarea className="plain-input" style={{ height: 90, padding: 10 }} maxLength={600} placeholder={t[2]} value={details} onChange={e => setDetails(e.target.value)} /></label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginTop: 10 }}>
          <label className="field-label"><span>Subject (optional)</span><input className="plain-input" value={subject} onChange={e => setSubject(e.target.value)} /></label>
          <label className="field-label"><span>Class (optional)</span><input className="plain-input" placeholder="e.g. Class 5" value={level} onChange={e => setLevel(e.target.value)} /></label>
          <label className="field-label"><span>Language</span><select className="plain-input" value={language} onChange={e => setLanguage(e.target.value)}><option value="en">English</option><option value="ta">Tamil</option><option value="both">English + Tamil</option></select></label>
        </div>
        <button className="primary-button" style={{ marginTop: 12 }} disabled={busy || details.trim().length < 3} onClick={run}>{busy ? 'Writing…' : 'Write it'}</button>
        {err && <p className="form-error">{err}</p>}
      </section>
      <section className="panel">
        <h3>Result</h3>
        {!out ? <p className="muted-line">The AI's draft appears here. Always read it before you send it.</p> : <>
          <pre className="fs-policy" style={{ maxHeight: 460 }} data-testid="ai-result">{out.text}</pre>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button className="secondary-button" onClick={() => { navigator.clipboard?.writeText(out.text); setCopied(true) }}><Copy size={14} /> {copied ? 'Copied' : 'Copy'}</button>
            {out.usage && <span className="muted-line">AI used today: {out.usage.used} / {out.usage.limit}</span>}
          </div>
        </>}
        <p className="muted-line" style={{ marginTop: 14 }}>More AI: <Link to="/school/id-cards">AI ID card designs</Link>. Parents and students get AI Learning, homework help and quizzes in the mobile app.</p>
      </section>
    </div>
  </>
}
