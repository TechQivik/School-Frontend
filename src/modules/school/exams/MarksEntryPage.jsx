import { useEffect, useRef, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Save, CheckCircle2, Upload, Download } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, OkBox, downloadCsv } from '../../../components/common/ui'
import { api } from '../../../api/client'
import { ExamSelect, useCan, useExams } from './common'
import { useConfirm } from '../../../components/common/ConfirmProvider'

function parseCsv(text) {
  const rows = [], row = []
  let value = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted && c === '"' && text[i + 1] === '"') { value += '"'; i++ }
    else if (c === '"') quoted = !quoted
    else if (!quoted && c === ',') { row.push(value); value = '' }
    else if (!quoted && (c === '\n' || c === '\r')) {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(value); value = ''
      if (row.some(cell => cell.trim())) rows.push(row.splice(0))
    } else value += c
  }
  row.push(value)
  if (row.some(cell => cell.trim())) rows.push(row)
  if (quoted) throw new Error('The CSV has an unclosed quoted value.')
  return rows
}

/** Teachers enter marks for one subject of one exam: whole class on one screen, absent tick, instant checks. */
export default function MarksEntryPage() {
  const confirm = useConfirm()
  const [sp, setSp] = useSearchParams()
  const { exams, err: listErr } = useExams()
  const can = useCan()
  const examId = sp.get('exam') || '', classId = sp.get('class') || '', subjectId = sp.get('subject') || ''
  const [sheet, setSheet] = useState(null), [rows, setRows] = useState([]), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  const fileRef = useRef(null)
  const setParam = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k === 'exam') { n.delete('subject'); n.delete('class') } if (k === 'class') n.delete('subject'); setSp(n, { replace: true }) }

  useEffect(() => {
    if (!examId) { setSheet(null); return }
    setErr(''); setOk('')
    const query = new URLSearchParams()
    if (subjectId) query.set('subjectId', subjectId)
    if (classId) query.set('classId', classId)
    api(`/school/exams/${examId}/marks-sheet${query.toString() ? `?${query}` : ''}`).then(r => {
      setSheet(r.data); setRows(r.data.students.map(s => ({ ...s, value: s.marks ?? '', dirty: false })))
    }).catch(e => { setErr(e.message); setSheet(null) })
  }, [examId, classId, subjectId])

  const max = sheet?.subject?.maxMarks ?? 0
  const bad = r => !r.absent && r.value !== '' && (isNaN(Number(r.value)) || Number(r.value) < 0 || Number(r.value) > max || Math.round(Number(r.value) * 2) !== Number(r.value) * 2)
  const errors = rows.filter(bad).length
  const filled = rows.filter(r => r.absent || r.value !== '').length
  const dirty = rows.some(r => r.dirty)
  const locked = sheet?.exam?.published
  const canEdit = can('MARKS', 'edit') && !locked
  const set = (i, patch) => setRows(rs => rs.map((r, j) => j === i ? { ...r, ...patch, dirty: true } : r))
  const downloadTemplate = () => downloadCsv(`marks-${sheet?.exam?.name || 'exam'}-${sheet?.subject?.subject || 'subject'}.csv`, rows.map(r => ({
    admissionNo: r.admissionNo || '', rollNo: r.rollNo || '', student: r.name, marks: r.value, absent: r.absent ? 'yes' : '',
  })))
  const importCsv = async event => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setErr(''); setOk('')
    try {
      const parsed = parseCsv(await file.text())
      if (parsed.length < 2) throw new Error('Add at least one student row to the CSV.')
      const headers = parsed[0].map((h, i) => h.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/\s+/g, ''))
      const col = key => headers.indexOf(key)
      // Rows are matched by admission number (template), roll number, or the old studentId column (older templates)
      const idCol = col('studentid'), admCol = col('admissionno'), rollCol = col('rollno'), marksCol = col('marks'), absentCol = col('absent')
      if ((idCol < 0 && admCol < 0 && rollCol < 0) || marksCol < 0) throw new Error('CSV needs admissionNo or rollNo and marks columns. Download the template for the correct format.')
      const mapped = new Map(), seen = new Set()
      for (const cells of parsed.slice(1)) {
        const id = idCol >= 0 ? cells[idCol]?.trim() : ''
        const adm = admCol >= 0 ? cells[admCol]?.trim() : ''
        const roll = rollCol >= 0 ? cells[rollCol]?.trim() : ''
        if (!id && !adm && !roll) continue
        const matches = rows.filter(r => adm ? String(r.admissionNo || '').toLowerCase() === adm.toLowerCase() : id ? String(r.studentId) === id : String(r.rollNo || '') === roll)
        if (matches.length !== 1) throw new Error(`Could not uniquely match student ${adm ? `admission no ${adm}` : id || `roll ${roll}`} in this class.`)
        const student = matches[0]
        if (seen.has(student.studentId)) throw new Error(`Student ${student.name} appears more than once in the CSV.`)
        const absent = ['yes', 'true', '1', 'x', 'ab', 'absent'].includes(String(cells[absentCol] || '').trim().toLowerCase())
        const mark = String(cells[marksCol] ?? '').trim()
        if (!absent && !mark) continue
        if (!absent && (!Number.isFinite(Number(mark)) || Number(mark) < 0 || Number(mark) > max || Math.round(Number(mark) * 2) !== Number(mark) * 2)) {
          throw new Error(`${student.name}: enter a mark from 0 to ${max} (halves allowed), or set absent to yes.`)
        }
        mapped.set(student.studentId, { value: absent ? '' : mark, absent, dirty: true })
        seen.add(student.studentId)
      }
      if (!mapped.size) throw new Error('No marks or absent flags were found in the CSV.')
      setRows(current => current.map(r => mapped.has(r.studentId) ? { ...r, ...mapped.get(r.studentId) } : r))
      setOk(`Imported marks for ${mapped.size} student${mapped.size === 1 ? '' : 's'}. Review them and save.`)
    } catch (e) { setErr(e.message) }
  }

  async function save() {
    if (errors) { setErr(`Fix ${errors} mark${errors > 1 ? 's' : ''} shown in red (0 to ${max}, halves allowed).`); return }
    setBusy(true); setErr(''); setOk('')
    try {
      const entries = rows.filter(r => r.dirty && (r.absent || r.value !== '')).map(r => ({ studentId: r.studentId, absent: r.absent, marks: r.absent ? undefined : Number(r.value) }))
      if (!entries.length) { setOk('Nothing new to save.'); return }
      const r = await api('/school/marks', { method: 'POST', body: { examId, classId: sheet.exam.classId, subjectId: sheet.subject.subjectId, entries } })
      setOk(r.message); setRows(rs => rs.map(x => ({ ...x, dirty: false, saved: x.saved || x.absent || x.value !== '' })))
      const s = await api(`/school/exams/${examId}/marks-sheet?subjectId=${sheet.subject.subjectId}&classId=${sheet.exam.classId}`); setSheet(s.data)
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const onKey = (e, i) => { if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); document.getElementById(`mk-${i + 1}`)?.focus() } else if (e.key === 'ArrowUp') { e.preventDefault(); document.getElementById(`mk-${i - 1}`)?.focus() } }

  return <>
    <PageHeader exportable={false} title="Marks entry" description="Choose the exam and subject, type the marks, then save. Press Enter to go to the next student."
      action={<ExamSelect exams={exams} value={examId} onChange={v => setParam('exam', v)} />} />
    <ErrorBox msg={listErr || err} /><OkBox msg={ok} />
    {!examId && <div className="panel empty-state">Choose an exam to start. Exams are created under <Link className="text-link" to="/school/exams">Examinations</Link>.</div>}
    {sheet && <section className="panel listing-panel">
      <div className="list-toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
        {sheet.exam.classes.length > 1 && <select className="plain-input" value={sheet.exam.classId} onChange={async e => { const nextClass = e.target.value; if (dirty && !(await confirm('You have unsaved marks. Leave this class?', { title: 'Unsaved marks', confirmLabel: 'Leave page', destructive: true }))) return; setParam('class', nextClass) }}>
          {sheet.exam.classes.map(c => <option key={c._id} value={c._id}>{c.name}{c.section ? ` ${c.section}` : ''}</option>)}</select>}
        <div className="seg-tabs">{sheet.schedule.map(s => <button key={s.subjectId} className={String(s.subjectId) === String(sheet.subject?.subjectId) ? 'on' : ''} onClick={async () => { if (dirty && !(await confirm('You have unsaved marks. Leave this subject?', { title: 'Unsaved marks', confirmLabel: 'Leave page', destructive: true }))) return; setParam('subject', s.subjectId) }}>
          {s.subject} <small>{s.entered}/{rows.length}</small></button>)}</div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className="muted-line">Max {max} · Pass {sheet.subject?.passMarks} · {filled}/{rows.length} filled</span>
          {canEdit && <>
            <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={importCsv} style={{ display: 'none' }} />
            <button className="secondary-button" disabled={busy} onClick={downloadTemplate}><Download size={15} /> CSV template</button>
            <button className="secondary-button" disabled={busy} onClick={() => fileRef.current?.click()}><Upload size={15} /> Import CSV</button>
          </>}
          {canEdit && <button className="primary-button" disabled={busy || !dirty} onClick={save}><Save size={16} /> {busy ? 'Saving…' : 'Save marks'}</button>}
          <Link className="secondary-button" to={`/school/results?exam=${examId}&class=${sheet.exam.classId}`}>Results</Link>
        </div>
      </div>
      {locked && <div className="warn-text" style={{ padding: '10px 18px' }}>Results are published, so marks are locked. The School Admin can unpublish on the Results page to correct them.</div>}
      {!can('MARKS', 'edit') && !locked && <div className="warn-text" style={{ padding: '10px 18px' }}>You can view marks only. Ask the School Admin for “Marks” edit access in User roles.</div>}
      <div className="table-scroll"><table className="data-table marks-table">
        <thead><tr><th style={{ width: 70 }}>Roll</th><th>Student</th><th style={{ width: 150 }}>Marks (out of {max})</th><th style={{ width: 90 }}>Absent</th><th style={{ width: 110 }}>Status</th></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={r.studentId} className={bad(r) ? 'row-bad' : ''}>
          <td>{r.rollNo || '—'}</td><td><strong>{r.name}</strong></td>
          <td><input id={`mk-${i}`} className={`plain-input mark-input ${bad(r) ? 'bad' : ''}`} inputMode="decimal" disabled={!canEdit || r.absent} value={r.absent ? '' : r.value} placeholder={r.absent ? 'AB' : '—'}
            onChange={e => set(i, { value: e.target.value.replace(/[^0-9.]/g, '') })} onKeyDown={e => onKey(e, i)} aria-label={`Marks for ${r.name}`} />
            {bad(r) && <div className="cell-error">0 to {max}</div>}</td>
          <td><input type="checkbox" disabled={!canEdit} checked={r.absent} onChange={e => set(i, { absent: e.target.checked })} aria-label={`${r.name} absent`} /></td>
          <td>{r.dirty ? <span className="status-pill pending">Not saved</span> : r.saved ? <span className="status-pill active"><CheckCircle2 size={12} /> Saved</span> : <span className="muted-line">Empty</span>}</td>
        </tr>)}</tbody></table>
        {!rows.length && <div className="empty-state">No active students in this class.</div>}</div>
    </section>}
  </>
}
