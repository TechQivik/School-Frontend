import { useEffect, useMemo, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Save, CheckCircle2 } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, OkBox } from '../../../components/common/ui'
import { api } from '../../../api/client'
import { ExamSelect, useCan, useExams } from './common'

/** Teachers enter marks for one subject of one exam: whole class on one screen, absent tick, instant checks. */
export default function MarksEntryPage() {
  const [sp, setSp] = useSearchParams()
  const { exams, err: listErr } = useExams()
  const can = useCan()
  const examId = sp.get('exam') || '', subjectId = sp.get('subject') || ''
  const [sheet, setSheet] = useState(null), [rows, setRows] = useState([]), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  const setParam = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k === 'exam') n.delete('subject'); setSp(n, { replace: true }) }

  useEffect(() => {
    if (!examId) { setSheet(null); return }
    setErr(''); setOk('')
    api(`/school/exams/${examId}/marks-sheet${subjectId ? `?subjectId=${subjectId}` : ''}`).then(r => {
      setSheet(r.data); setRows(r.data.students.map(s => ({ ...s, value: s.marks ?? '', dirty: false })))
    }).catch(e => { setErr(e.message); setSheet(null) })
  }, [examId, subjectId])

  const max = sheet?.subject?.maxMarks ?? 0
  const bad = r => !r.absent && r.value !== '' && (isNaN(Number(r.value)) || Number(r.value) < 0 || Number(r.value) > max || Math.round(Number(r.value) * 2) !== Number(r.value) * 2)
  const errors = rows.filter(bad).length
  const filled = rows.filter(r => r.absent || r.value !== '').length
  const dirty = rows.some(r => r.dirty)
  const locked = sheet?.exam?.published
  const canEdit = can('MARKS', 'edit') && !locked
  const set = (i, patch) => setRows(rs => rs.map((r, j) => j === i ? { ...r, ...patch, dirty: true } : r))

  async function save() {
    if (errors) { setErr(`Fix ${errors} mark${errors > 1 ? 's' : ''} shown in red (0 to ${max}, halves allowed).`); return }
    setBusy(true); setErr(''); setOk('')
    try {
      const entries = rows.filter(r => r.dirty && (r.absent || r.value !== '')).map(r => ({ studentId: r.studentId, absent: r.absent, marks: r.absent ? undefined : Number(r.value) }))
      if (!entries.length) { setOk('Nothing new to save.'); return }
      const r = await api('/school/marks', { method: 'POST', body: { examId, subjectId: sheet.subject.subjectId, entries } })
      setOk(r.message); setRows(rs => rs.map(x => ({ ...x, dirty: false, saved: x.saved || x.absent || x.value !== '' })))
      const s = await api(`/school/exams/${examId}/marks-sheet?subjectId=${sheet.subject.subjectId}`); setSheet(s.data)
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const onKey = (e, i) => { if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); document.getElementById(`mk-${i + 1}`)?.focus() } else if (e.key === 'ArrowUp') { e.preventDefault(); document.getElementById(`mk-${i - 1}`)?.focus() } }

  return <>
    <PageHeader title="Marks entry" description="Choose the exam and subject, type the marks, then save. Press Enter to go to the next student."
      action={<ExamSelect exams={exams} value={examId} onChange={v => setParam('exam', v)} />} />
    <ErrorBox msg={listErr || err} /><OkBox msg={ok} />
    {!examId && <div className="panel empty-state">Choose an exam to start. Exams are created under <Link className="text-link" to="/school/exams">Examinations</Link>.</div>}
    {sheet && <section className="panel listing-panel">
      <div className="list-toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="seg-tabs">{sheet.schedule.map(s => <button key={s.subjectId} className={String(s.subjectId) === String(sheet.subject?.subjectId) ? 'on' : ''} onClick={() => { if (dirty && !confirm('You have unsaved marks. Leave this subject?')) return; setParam('subject', s.subjectId) }}>
          {s.subject} <small>{s.entered}/{rows.length}</small></button>)}</div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className="muted-line">Max {max} · Pass {sheet.subject?.passMarks} · {filled}/{rows.length} filled</span>
          {canEdit && <button className="primary-button" disabled={busy || !dirty} onClick={save}><Save size={16} /> {busy ? 'Saving…' : 'Save marks'}</button>}
          <Link className="secondary-button" to={`/school/results?exam=${examId}`}>Results</Link>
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
