import { useEffect, useMemo, useRef, useState } from 'react'
import { Upload, Sparkles, Trash2, Download, FileText, Plus, Save } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, OkBox, fmtDate } from '../../../components/common/ui'
import { api, downloadFile } from '../../../api/client'
import { pdfToText, fileToBase64 } from '../../../lib/pdfText'
import { Tabs, useCan } from './common'
import { useConfirm } from '../../../components/common/ConfirmProvider'

const TYPES = [['mcq', 'Multiple choice', 1], ['fill', 'Fill in the blanks', 1], ['truefalse', 'True / false', 1], ['short', 'Short answer', 2], ['long', 'Long answer', 5]]
const TYPE_NAME = Object.fromEntries(TYPES.map(([k, l]) => [k, l]))

/** AI question papers: add chapters from PDFs, let AI write questions from them, pick questions, print the paper. */
export default function QuestionPapersPage() {
  const confirm = useConfirm()
  const can = useCan()
  const [tab, setTab] = useState('make'), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState('')
  const [classes, setClasses] = useState([]), [subjects, setSubjects] = useState([]), [chapters, setChapters] = useState(null), [papers, setPapers] = useState(null)
  const [f, setF] = useState({ classId: '', subjectId: '' })
  // chapter upload
  const fileRef = useRef(null), [chName, setChName] = useState(''), [progress, setProgress] = useState('')
  // generate
  const [pick, setPick] = useState([]), [counts, setCounts] = useState({ mcq: 5, fill: 5, truefalse: 0, short: 4, long: 2 }), [difficulty, setDifficulty] = useState('mixed'), [language, setLanguage] = useState('en')
  const [qs, setQs] = useState([]), [chosen, setChosen] = useState(new Set())
  const [paper, setPaper] = useState({ title: '', durationMinutes: 90, instructions: 'Answer all questions. Write neatly.' })

  useEffect(() => { Promise.all([api('/school/classes?limit=100'), api('/school/subjects?limit=200')]).then(([c, s]) => { setClasses(c.data.items); setSubjects(s.data.items) }).catch(e => setErr(e.message)) }, [])
  const loadChapters = () => api(`/school/question-bank/chapters?${new URLSearchParams(Object.entries(f).filter(([, v]) => v))}`).then(r => setChapters(r.data.items)).catch(e => setErr(e.message))
  const loadPapers = () => api('/school/question-papers').then(r => setPapers(r.data.items)).catch(e => setErr(e.message))
  useEffect(() => { loadChapters() }, [f.classId, f.subjectId])
  useEffect(() => { if (tab === 'papers') loadPapers() }, [tab])
  const subjOpts = useMemo(() => subjects.filter(s => !f.classId || !s.classId || s.classId === f.classId), [subjects, f.classId])
  const run = async (key, fn) => { setBusy(key); setErr(''); setOk(''); try { await fn() } catch (e) { setErr(e.message) } finally { setBusy(''); setProgress('') } }

  const addChapter = e => {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file) return
    if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) return setErr('Please choose a PDF file.')
    if (!chName.trim()) return setErr('Type the chapter name first (e.g. "Chapter 3 – Fractions").')
    run('upload', async () => {
      setProgress('Reading the PDF…')
      let text = '', pages = 0
      try { const r = await pdfToText(file, (i, n) => setProgress(`Reading page ${i} of ${n}…`)); text = r.text; pages = r.pages } catch { text = '' }
      const body = { ...f, chapter: chName.trim(), fileName: file.name, pages, text }
      if (text.length < 300) {
        if (file.size > 8 * 1024 * 1024) throw new Error('This looks like a scanned PDF and it is larger than 8 MB. Please split the chapter into smaller PDFs.')
        setProgress('This looks like a scanned book – Qivi AI is reading it (can take a minute)…')
        body.pdfBase64 = await fileToBase64(file)
      }
      const r = await api('/school/question-bank/chapters', { method: 'POST', body })
      setOk(r.message); setChName(''); loadChapters()
    })
  }
  const generate = () => run('gen', async () => {
    const r = await api('/school/question-bank/generate', { method: 'POST', body: { chapterIds: pick, counts, difficulty, language } })
    setQs(q => [...r.data.questions, ...q]); setChosen(c => new Set([...c, ...r.data.questions.map(q => q.id)]))
    setOk(`Qivi wrote ${r.data.questions.length} questions. Untick any you do not want, change marks, then save the paper.`)
  })
  const picked = qs.filter(q => chosen.has(q.id))
  const total = picked.reduce((a, q) => a + Number(q.marks || 0), 0)
  const savePaper = () => run('save', async () => {
    if (!picked.length) throw new Error('Tick at least one question.')
    const sections = TYPES.map(([k, l], i) => ({ title: `Section ${'ABCDE'[i]} – ${l}`, questions: picked.filter(q => q.type === k) })).filter(s => s.questions.length).map((s, i) => ({ ...s, title: `Section ${'ABCDE'[i]} – ${s.title.split(' – ')[1]}` }))
    const r = await api('/school/question-papers', { method: 'POST', body: { ...paper, ...f, chapterIds: pick, sections } })
    setOk(r.message + ' Find it under “Saved papers”.'); setQs([]); setChosen(new Set()); setTab('papers')
  })
  const editQ = (id, patch) => setQs(list => list.map(q => q.id === id ? { ...q, ...patch } : q))

  return <>
    <PageHeader title="AI question papers" description="Add textbook chapters as PDF, let Qivi AI write questions from them, choose the ones you want and print the paper with an answer key." />
    <ErrorBox msg={err} /><OkBox msg={ok} />
    <section className="panel listing-panel">
      <div className="list-toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
        <Tabs value={tab} onChange={setTab} tabs={[['make', '1. Chapters & questions'], ['papers', '2. Saved papers']]} />
        {tab === 'make' && <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <select className="plain-input" value={f.classId} onChange={e => setF({ classId: e.target.value, subjectId: '' })}><option value="">All classes</option>{classes.map(c => <option key={c._id} value={c._id}>{c.name}{c.section ? ' ' + c.section : ''}</option>)}</select>
          <select className="plain-input" value={f.subjectId} onChange={e => setF(x => ({ ...x, subjectId: e.target.value }))}><option value="">All subjects</option>{subjOpts.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}</select>
        </div>}
      </div>
      {tab === 'make' && <div className="qp-grid">
        <div>
          <h3 className="qp-h">Chapters</h3>
          {can('QUESTION_PAPERS', 'create') && <div className="qp-upload">
            <input className="plain-input" placeholder='Chapter name, e.g. "Chapter 3 – Fractions"' value={chName} maxLength={120} onChange={e => setChName(e.target.value)} />
            <input ref={fileRef} type="file" accept="application/pdf" hidden onChange={addChapter} />
            <button className="secondary-button" disabled={!!busy} onClick={() => fileRef.current.click()}><Upload size={16} /> {busy === 'upload' ? 'Adding…' : 'Add chapter PDF'}</button>
            {!f.classId && <small className="muted-line">Tip: choose the class and subject above first, so the chapter is filed under them.</small>}
            {progress && <small className="muted-line">{progress}</small>}
          </div>}
          <div className="qp-chapters">{chapters === null ? <div className="empty-state">Loading…</div> : chapters.length ? chapters.map(c => <label key={c._id} className={pick.includes(c._id) ? 'on' : ''}>
            <input type="checkbox" checked={pick.includes(c._id)} onChange={e => setPick(p => e.target.checked ? [...p, c._id].slice(0, 6) : p.filter(x => x !== c._id))} />
            <span><b>{c.chapter}</b><small>{[c.className, c.subject, c.pages && `${c.pages} pages`, c.source === 'AI_READ' && 'read by AI'].filter(Boolean).join(' · ')}</small></span>
            {can('QUESTION_PAPERS', 'delete') && <button className="icon-button" title="Remove chapter" onClick={async e => { e.preventDefault(); if (await confirm(`Remove "${c.chapter}"?`, { title: 'Remove chapter', confirmLabel: 'Remove', destructive: true })) await run('del', async () => { await api(`/school/question-bank/chapters/${c._id}`, { method: 'DELETE' }); setPick(p => p.filter(x => x !== c._id)); loadChapters() }) }}><Trash2 size={15} /></button>}
          </label>) : <div className="empty-state">No chapters yet. Add a chapter PDF to begin.</div>}</div>
        </div>
        <div>
          <h3 className="qp-h">Questions to write</h3>
          <div className="qp-counts">{TYPES.map(([k, l]) => <label key={k}><span>{l}</span><input className="plain-input" type="number" min={0} max={15} value={counts[k]} onChange={e => setCounts(c => ({ ...c, [k]: Math.max(0, Math.min(15, Number(e.target.value) || 0)) }))} /></label>)}</div>
          <div className="two-col">
            <label><span className="field-label">Difficulty</span><select className="plain-input" value={difficulty} onChange={e => setDifficulty(e.target.value)}><option value="mixed">Mixed</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
            <label><span className="field-label">Language</span><select className="plain-input" value={language} onChange={e => setLanguage(e.target.value)}><option value="en">English</option><option value="ta">Tamil (print from browser)</option><option value="same">Same as the chapter</option></select></label>
          </div>
          <button className="primary-button" style={{ marginTop: 12, width: '100%' }} disabled={!!busy || !pick.length} onClick={generate}><Sparkles size={16} /> {busy === 'gen' ? 'Qivi is writing questions…' : pick.length ? `Write questions from ${pick.length} chapter${pick.length > 1 ? 's' : ''}` : 'Tick chapters first'}</button>
        </div>
      </div>}
      {tab === 'make' && !!qs.length && <div className="qp-questions">
        <div className="qp-paper">
          <input className="plain-input" placeholder="Paper title, e.g. Term 1 – Science" value={paper.title} onChange={e => setPaper(p => ({ ...p, title: e.target.value }))} />
          <input className="plain-input" type="number" min={0} max={300} style={{ width: 130 }} value={paper.durationMinutes} onChange={e => setPaper(p => ({ ...p, durationMinutes: Number(e.target.value) || 0 }))} title="Time in minutes" />
          <input className="plain-input" style={{ flex: 2 }} value={paper.instructions} onChange={e => setPaper(p => ({ ...p, instructions: e.target.value }))} placeholder="Instructions" />
          <button className="primary-button" disabled={!!busy || !picked.length || paper.title.trim().length < 3} onClick={savePaper}><Save size={16} /> Save paper ({picked.length} questions, {total} marks)</button>
        </div>
        {TYPES.map(([k, l]) => qs.some(q => q.type === k) && <div key={k}><h4 className="qp-h">{l}</h4>
          {qs.filter(q => q.type === k).map(q => <div className={`qp-q ${chosen.has(q.id) ? 'on' : ''}`} key={q.id}>
            <input type="checkbox" checked={chosen.has(q.id)} onChange={e => setChosen(c => { const n = new Set(c); e.target.checked ? n.add(q.id) : n.delete(q.id); return n })} />
            <div style={{ flex: 1 }}>
              <textarea className="plain-input" rows={2} value={q.question} onChange={e => editQ(q.id, { question: e.target.value })} />
              {q.type === 'mcq' && <div className="qp-opts">{q.options.map((o, i) => <span key={i} className={o === q.answer ? 'right' : ''}>({'abcd'[i]}) {o}</span>)}</div>}
              <small className="muted-line">Answer: {q.answer}{q.chapter ? ` · ${q.chapter}` : ''}</small>
            </div>
            <label className="qp-marks">Marks<input className="plain-input" type="number" min={0.5} max={50} step={0.5} value={q.marks} onChange={e => editQ(q.id, { marks: Number(e.target.value) || 1 })} /></label>
          </div>)}
        </div>)}
      </div>}
      {tab === 'papers' && <div className="table-scroll"><table className="data-table">
        <thead><tr><th>Paper</th><th>Class</th><th>Subject</th><th>Questions</th><th>Marks</th><th>Made on</th><th /></tr></thead>
        <tbody>{(papers || []).map(p => <tr key={p._id}><td><strong><FileText size={14} /> {p.title}</strong></td><td>{p.className || '—'}</td><td>{p.subject || '—'}</td><td>{p.questions}</td><td>{p.totalMarks}</td><td>{fmtDate(p.createdAt)}</td>
          <td className="action-col"><div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
            <button className="secondary-button" style={{ height: 32, fontSize: 12 }} onClick={() => run('dl', () => downloadFile(`/school/question-papers/${p._id}/pdf`, 'question-paper.pdf'))}><Download size={14} /> Paper</button>
            <button className="secondary-button" style={{ height: 32, fontSize: 12 }} onClick={() => run('dl', () => downloadFile(`/school/question-papers/${p._id}/pdf?answers=1`, 'answer-key.pdf'))}><Download size={14} /> Answer key</button>
            <button className="secondary-button" style={{ height: 32, fontSize: 12 }} onClick={() => run('pr', () => printPaper(p._id))}>Print (any language)</button>
            {can('QUESTION_PAPERS', 'delete') && <button className="secondary-button" style={{ height: 32, fontSize: 12, color: '#c53030' }} onClick={async () => { if (await confirm(`Delete "${p.title}"?`, { title: 'Delete question paper', confirmLabel: 'Delete paper', destructive: true })) await run('del', async () => { await api(`/school/question-papers/${p._id}`, { method: 'DELETE' }); loadPapers() }) }}>Delete</button>}
          </div></td></tr>)}</tbody></table>
        {papers && !papers.length && <div className="empty-state">No saved papers yet.</div>}</div>}
    </section>
  </>
}

// Browser print view: works for Tamil and other scripts that the server PDF cannot draw.
async function printPaper(id) {
  const { data: { paper: p } } = await api(`/school/question-papers/${id}`)
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  let n = 0
  const body = p.sections.map(s => `<h3>${esc(s.title)} <span>${s.questions.reduce((a, q) => a + q.marks, 0)} marks</span></h3>` + s.questions.map(q => `<div class="q"><b>${++n}.</b> ${esc(q.question)} <i>[${q.marks}]</i>${q.type === 'mcq' ? `<div class="o">${q.options.map((o, i) => `<span>(${'abcd'[i]}) ${esc(o)}</span>`).join('')}</div>` : ''}${q.type === 'truefalse' ? '<div class="o">True / False</div>' : ''}${q.type === 'long' ? '<div class="sp l"></div>' : q.type === 'short' ? '<div class="sp"></div>' : ''}</div>`).join('')).join('')
  const w = window.open('', '_blank')
  if (!w) throw new Error('Allow pop-ups for this site to print.')
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(p.title)}</title><style>body{font-family:Arial,'Noto Sans Tamil',sans-serif;max-width:760px;margin:24px auto;color:#111}h1{text-align:center;font-size:20px;margin:0}h2{text-align:center;font-size:15px;margin:6px 0}.m{text-align:center;color:#555;font-size:13px;border-bottom:2px solid #333;padding-bottom:8px}h3{background:#f1f5f9;padding:6px 10px;font-size:14px;display:flex;justify-content:space-between}h3 span{font-weight:normal;color:#555}.q{margin:10px 0;font-size:14px;line-height:1.5}.q i{float:right;color:#666;font-style:normal}.o{display:grid;grid-template-columns:1fr 1fr;margin:4px 0 0 22px}.sp{height:40px}.sp.l{height:110px}@media print{button{display:none}}</style></head><body>
  <h1>${esc(p.title)}</h1><div class="m">${[p.className && 'Class: ' + esc(p.className), p.subject && 'Subject: ' + esc(p.subject), p.durationMinutes && 'Time: ' + p.durationMinutes + ' min', 'Max marks: ' + p.totalMarks].filter(Boolean).join(' &nbsp; ')}</div>
  <p>Name: ____________________ &nbsp; Roll no: ______</p>${p.instructions ? `<p><i>${esc(p.instructions)}</i></p>` : ''}${body}<p style="text-align:center;color:#999">*** All the best ***</p><button onclick="print()">Print</button></body></html>`)
  w.document.close(); setTimeout(() => w.print(), 400)
}
