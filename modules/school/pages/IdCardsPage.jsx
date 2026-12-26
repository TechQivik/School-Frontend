// ID cards (students / staff) and exam hall tickets: AI design suggestions, live preview, print on A4 (10 cards per page).
import { useEffect, useMemo, useState } from 'react'
import { api } from '../../../api/client'
import PageHeader from '../../../components/common/PageHeader'

const FIELD_LABELS = { class: 'Class', rollNo: 'Roll no', dob: 'Date of birth', bloodGroup: 'Blood group', parent: 'Parent', phone: 'Phone', address: 'Address', apaar: 'APAAR ID' }
const THEMES = ['classic', 'modern', 'minimal', 'bold']
const d8 = d => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : ''
const cl = c => [c.name, c.section].filter(Boolean).join(' - ')
const initials = n => String(n || '?').split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase()

export function IdCard({ p, school, design }) {
  const d = design, rows = []
  if (p.kind === 'STAFF') { rows.push(['Role', p.role]); if (d.fields.includes('bloodGroup') && p.bloodGroup) rows.push(['Blood group', p.bloodGroup]); if (d.fields.includes('phone') && p.phone) rows.push(['Phone', p.phone]) }
  else for (const f of d.fields) {
    const v = { class: p.className, rollNo: p.rollNo, dob: d8(p.dob), bloodGroup: p.bloodGroup, parent: p.parent, phone: p.phone, address: p.address, apaar: p.apaarId }[f]
    if (v) rows.push([FIELD_LABELS[f], v])
  }
  return <div className={`idc idc-${d.theme} idc-${d.layout}`} style={{ '--p': d.primary, '--a': d.accent }}>
    <div className="idc-top">{school.logoUrl ? <img src={school.logoUrl} alt="" /> : <span className="idc-logo">{initials(school.name)}</span>}<div><b>{school.name}</b><small>{school.address}</small></div></div>
    <div className="idc-body">
      <div className="idc-photo">{p.photoUrl ? <img src={p.photoUrl} alt="" /> : <span>{initials(p.name)}</span>}</div>
      <div className="idc-info">
        <div className="idc-name">{p.name}</div>
        <div className="idc-id">{p.kind === 'STAFF' ? 'Staff ID' : 'Adm no'}: {p.idNo || '—'}</div>
        {rows.slice(0, d.layout === 'horizontal' ? 4 : 6).map(([k, v]) => <div className="idc-row" key={k}><span>{k}</span><b>{v}</b></div>)}
      </div>
      <div className="idc-qr" dangerouslySetInnerHTML={{ __html: p.qr }} />
    </div>
    <div className="idc-foot"><span>{d.tagline || (p.kind === 'STAFF' ? 'STAFF' : 'STUDENT')}</span>{d.validTill && <span>Valid till {d.validTill}</span>}{school.phone && <span>☎ {school.phone}</span>}</div>
  </div>
}

export default function IdCardsPage() {
  const [tab, setTab] = useState('cards')
  return <>
    <div className="no-print"><PageHeader exportable={false} title="ID cards & hall tickets" description="Design with AI, preview, and print. Every card has a QR code for gate / class attendance." />
      <div className="fs-tabs">{[['cards', 'ID cards'], ['hall', 'Hall tickets']].map(([k, l]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div></div>
    {tab === 'cards' ? <Cards /> : <HallTickets />}
  </>
}

function Cards() {
  const [classes, setClasses] = useState([]), [type, setType] = useState('STUDENT'), [classId, setClassId] = useState('')
  const [data, setData] = useState(null), [design, setDesign] = useState(null), [wish, setWish] = useState(''), [ideas, setIdeas] = useState(null)
  const [busy, setBusy] = useState(''), [msg, setMsg] = useState(''), [err, setErr] = useState('')
  useEffect(() => { api('/school/classes?limit=200').then(r => setClasses(r.data?.items || [])).catch(() => {}) }, [])
  useEffect(() => {
    setErr(''); if (type === 'STUDENT' && !classId) { setData(null); return }
    api(`/school/id-cards?type=${type}${type === 'STUDENT' ? `&classId=${classId}` : ''}`).then(r => { setData(r.data); setDesign(x => x || r.data.school.design) }).catch(e => setErr(e.message))
  }, [type, classId])
  useEffect(() => { if (!design) api('/school/id-cards?type=STAFF').then(r => setDesign(r.data.school.design)).catch(() => {}) }, [design])
  const suggest = async () => { setBusy('ai'); setErr(''); try { const r = await api('/school/id-cards/ai-design', { method: 'POST', body: { prompt: wish } }); setIdeas(r.data) } catch (e) { setErr(e.message) } finally { setBusy('') } }
  const save = async () => { setBusy('save'); setMsg(''); try { const r = await api('/school/id-cards/design', { method: 'PUT', body: { design } }); setDesign(r.data.design); setMsg('Design saved. It is used for all cards and the app.') } catch (e) { setErr(e.message) } finally { setBusy('') } }
  const set = (k, v) => setDesign(o => ({ ...o, [k]: v }))
  const sample = data?.items?.[0] || { kind: type, name: type === 'STAFF' ? 'Staff Name' : 'Student Name', idNo: 'A001', className: 'Class 5 - A', rollNo: '1', dob: '2016-06-01', bloodGroup: 'O+', parent: 'Parent Name', phone: '98xxxxxx10', role: 'Teacher', qr: '' }
  const school = data?.school || { name: 'Your School', address: '' }
  return <>
    <div className="fs-grid no-print">
      <section className="panel" data-testid="id-design">
        <h3>✨ Design with AI</h3>
        <div style={{ display: 'flex', gap: 8 }}><input className="plain-input" placeholder='Describe the look, e.g. "traditional maroon and gold"' value={wish} onChange={e => setWish(e.target.value)} />
          <button className="primary-button" disabled={busy === 'ai'} onClick={suggest}>{busy === 'ai' ? 'Thinking…' : 'Suggest designs'}</button></div>
        {ideas && <div className="idc-ideas">{ideas.designs.map((x, i) => <button key={i} type="button" onClick={() => setDesign(o => ({ ...o, ...x }))} title={x.why}>
          <span><i style={{ background: x.primary }} /><i style={{ background: x.accent }} /></span><b>{x.name}</b><small>{x.theme} · {x.layout}</small><small>{x.why}</small></button>)}
          {!ideas.ai && <p className="muted-line">AI is not available now; showing ready designs.</p>}</div>}
        {design && <>
          <h3 style={{ marginTop: 16 }}>Adjust</h3>
          <div className="idc-ctrl">
            <label>Style<select className="plain-input" value={design.theme} onChange={e => set('theme', e.target.value)}>{THEMES.map(t => <option key={t}>{t}</option>)}</select></label>
            <label>Layout<select className="plain-input" value={design.layout} onChange={e => set('layout', e.target.value)}><option value="vertical">Vertical (portrait)</option><option value="horizontal">Horizontal</option></select></label>
            <label>Main colour<input type="color" value={design.primary} onChange={e => set('primary', e.target.value)} /></label>
            <label>Accent<input type="color" value={design.accent} onChange={e => set('accent', e.target.value)} /></label>
            <label>Tagline<input className="plain-input" maxLength={60} value={design.tagline} onChange={e => set('tagline', e.target.value)} /></label>
            <label>Valid till<input className="plain-input" maxLength={20} placeholder="e.g. Mar 2027" value={design.validTill} onChange={e => set('validTill', e.target.value)} /></label>
          </div>
          <div className="fs-checks">{Object.entries(FIELD_LABELS).map(([k, l]) => <label key={k}><input type="checkbox" checked={design.fields.includes(k)} onChange={() => set('fields', design.fields.includes(k) ? design.fields.filter(x => x !== k) : [...design.fields, k])} /> {l}</label>)}</div>
          <button className="primary-button" disabled={busy === 'save'} onClick={save}>Save design</button>{msg && <span className="muted-line" style={{ marginLeft: 10 }}>{msg}</span>}
        </>}
      </section>
      <section className="panel"><h3>Preview</h3>{design && <div className="idc-preview"><IdCard p={sample} school={school} design={design} /></div>}</section>
    </div>
    <section className="panel no-print" style={{ marginTop: 14 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <select className="plain-input" style={{ width: 160 }} value={type} onChange={e => setType(e.target.value)}><option value="STUDENT">Students</option><option value="STAFF">Staff</option></select>
        {type === 'STUDENT' && <select className="plain-input" style={{ width: 220 }} value={classId} onChange={e => setClassId(e.target.value)} data-testid="id-class"><option value="">Choose class</option>{classes.map(c => <option key={c._id} value={c._id}>{cl(c)}</option>)}</select>}
        <button className="primary-button" disabled={!data?.items?.length} onClick={() => window.print()}>🖨 Print {data?.items?.length || 0} cards</button>
        <span className="muted-line">Prints 10 cards on each A4 sheet (CR80 size 54 × 86 mm). Choose "Background graphics" in the print window.</span>
      </div>
      {err && <p className="form-error">{err}</p>}
    </section>
    {data && design && <div className="print-area idc-sheet" data-testid="id-sheet">{data.items.map(p => <IdCard key={p._id} p={p} school={data.school} design={design} />)}</div>}
  </>
}

function HallTickets() {
  const [exams, setExams] = useState([]), [examId, setExamId] = useState(''), [classId, setClassId] = useState(''), [data, setData] = useState(null), [err, setErr] = useState('')
  useEffect(() => { api('/school/exams?limit=200').then(r => setExams(r.data?.items || [])).catch(() => {}) }, [])
  useEffect(() => { setErr(''); if (!examId) { setData(null); return } api(`/school/hall-tickets?examId=${examId}${classId ? `&classId=${classId}` : ''}`).then(r => setData(r.data)).catch(e => setErr(e.message)) }, [examId, classId])
  const classesOf = useMemo(() => { const m = new Map(); for (const s of data?.items || []) m.set(s.classId || s.className, s.className); return m }, [data])
  return <>
    <section className="panel no-print">
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <select className="plain-input" style={{ width: 260 }} value={examId} onChange={e => { setExamId(e.target.value); setClassId('') }} data-testid="ht-exam"><option value="">Choose exam</option>{exams.map(x => <option key={x._id} value={x._id}>{x.name}{x.term ? ` · ${x.term}` : ''}</option>)}</select>
        <button className="primary-button" disabled={!data?.items?.length} onClick={() => window.print()}>🖨 Print {data?.items?.length || 0} hall tickets</button>
        <span className="muted-line">One A4 page per student, with the exam timetable and a QR for verification.</span>
      </div>
      {err && <p className="form-error">{err}</p>}
      {data && !data.schedule.length && <p className="form-error">This exam has no timetable yet. Add subjects and dates in Exams → Edit.</p>}
    </section>
    {data && <div className="print-area" data-testid="ht-sheet">{data.items.map(p => <div key={p._id} className="ht" style={{ '--p': data.school.design.primary }}>
      <div className="ht-head">{data.school.logoUrl && <img src={data.school.logoUrl} alt="" />}<div><h2>{data.school.name}</h2><p>{data.school.address}</p></div></div>
      <div className="ht-title">HALL TICKET · {data.exam.name}{data.exam.term ? ` (${data.exam.term})` : ''}</div>
      <div className="ht-who">
        <div className="ht-photo">{p.photoUrl ? <img src={p.photoUrl} alt="" /> : <span>Affix photo</span>}</div>
        <table><tbody><tr><th>Name</th><td>{p.name}</td></tr><tr><th>Admission no</th><td>{p.idNo}</td></tr><tr><th>Class</th><td>{p.className}</td></tr><tr><th>Roll no</th><td>{p.rollNo || '—'}</td></tr><tr><th>Date of birth</th><td>{d8(p.dob)}</td></tr></tbody></table>
        <div className="ht-qr" dangerouslySetInnerHTML={{ __html: p.qr }} />
      </div>
      <table className="ht-tt"><thead><tr><th>Date</th><th>Day</th><th>Subject</th><th>Time</th><th>Invigilator sign</th></tr></thead>
        <tbody>{data.schedule.map((r, i) => <tr key={i}><td>{d8(r.date)}</td><td>{r.date ? new Date(r.date).toLocaleDateString('en-IN', { weekday: 'short' }) : ''}</td><td>{r.subject}</td><td>{[r.startTime, r.endTime].filter(Boolean).join(' – ')}</td><td /></tr>)}</tbody></table>
      <ol className="ht-ins">{data.instructions.map(x => <li key={x}>{x}</li>)}</ol>
      <div className="ht-sign"><span>Class teacher</span><span>Principal</span></div>
    </div>)}</div>}
    {classesOf.size > 1 && null}
  </>
}
