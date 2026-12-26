import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Download, Sparkles, Send, Undo2, Save, Palette } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, OkBox, downloadCsv } from '../../../components/common/ui'
import { api, downloadFile } from '../../../api/client'
import { useAuth } from '../../../context/AuthContext'
import { useConfirm } from '../../../components/common/ConfirmProvider'
import { isSchoolAdminRole } from '../../../utils/roles'
import { ExamSelect, Tabs, useCan, useExams } from './common'

/** Class results with rank, publish / unpublish, report cards (one or all) and teacher remarks with AI drafts. */
export default function ResultsPage() {
  const confirm = useConfirm()
  const [sp, setSp] = useSearchParams()
  const { exams, err: listErr } = useExams()
  const { user } = useAuth(); const isAdmin = isSchoolAdminRole(user), isParent = user?.role === 'PARENT'
  const can = useCan()
  const examId = sp.get('exam') || '', classId = sp.get('class') || ''
  const [tab, setTab] = useState('results'), [d, setD] = useState(null), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState('')
  const [remarks, setRemarks] = useState(null)
  const load = () => { if (!examId) return setD(null); setErr(''); api(`/school/exams/${examId}/results${classId ? `?classId=${classId}` : ''}`).then(r => setD(r.data)).catch(e => { setErr(e.message); setD(null) }) }
  useEffect(() => { load(); setRemarks(null); setOk('') }, [examId, classId])
  useEffect(() => { if (tab === 'remarks' && examId && !remarks) api(`/school/exams/${examId}/remarks${classId ? `?classId=${classId}` : ''}`).then(r => setRemarks(r.data.students.map(s => ({ ...s, dirty: false })))).catch(e => setErr(e.message)) }, [tab, examId, classId, remarks])

  const run = async (key, fn) => { setBusy(key); setErr(''); setOk(''); try { await fn() } catch (e) { setErr(e.message) } finally { setBusy('') } }
  // Publish is allowed only when every student's marks are entered for every subject (the server checks all classes of the exam).
  const publish = async () => {
    if (!(await confirm('Publish these results to parents now?', { title: 'Publish results', confirmLabel: 'Publish results' }))) return
    return run('pub', async () => { const r = await api(`/school/exams/${examId}/publish`, { method: 'POST', body: {} }); setOk(r.message); load() })
  }
  const unpublish = async () => { if (await confirm('Unpublish results? Parents will stop seeing them until you publish again.', { title: 'Unpublish results', confirmLabel: 'Unpublish results', destructive: true })) await run('pub', async () => { const r = await api(`/school/exams/${examId}/unpublish`, { method: 'POST' }); setOk(r.message); load() }) }
  const card = (sid, name) => run('rc' + (sid || 'all'), () => downloadFile(`${sid ? `/school/exams/${examId}/report-card/${sid}` : `/school/exams/${examId}/report-cards`}?classId=${d.exam.classId}`, `report-card-${name}.pdf`))
  const acknowledge = studentId => run('ack' + studentId, async () => {
    const response = await api(`/school/exams/${examId}/report-card/${studentId}/acknowledge`, { method: 'POST' })
    setOk(response.message); load()
  })
  const aiDraft = () => run('ai', async () => {
    const empty = remarks.filter(r => !r.remark.trim() && r.result !== 'PENDING').map(r => r.studentId)
    if (!empty.length) { setOk('Every student already has a remark.'); return }
    const r = await api(`/school/exams/${examId}/remarks/ai`, { method: 'POST', body: { classId: d.exam.classId, studentIds: empty } })
    const by = new Map(r.data.remarks.map(x => [String(x.studentId), x.remark]))
    setRemarks(rs => rs.map(x => by.has(String(x.studentId)) ? { ...x, remark: by.get(String(x.studentId)), dirty: true } : x))
    setOk(`Qivi drafted ${by.size} remark${by.size === 1 ? '' : 's'}. Please read and edit, then save.`)
  })
  const saveRemarks = () => run('save', async () => {
    const list = remarks.filter(r => r.dirty).map(r => ({ studentId: r.studentId, remark: r.remark }))
    if (!list.length) { setOk('Nothing new to save.'); return }
    const r = await api(`/school/exams/${examId}/remarks`, { method: 'PUT', body: { classId: d.exam.classId, remarks: list } }); setOk(r.message); setRemarks(rs => rs.map(x => ({ ...x, dirty: false })))
  })
  const s = d?.stats
  const marksMissing = (s?.subjects || []).reduce((n, x) => n + Math.max(0, (s.students || 0) - (x.entered || 0)), 0)
  const exportCsv = () => downloadCsv(`results-${d.exam.name}.csv`, d.results.map(r => ({ Roll: r.rollNo, Name: r.name, ...Object.fromEntries(r.subjects.map(x => [x.subject, x.absent ? 'AB' : x.marks ?? ''])), Total: r.total, Max: r.max, Percentage: r.percentage, Grade: r.grade, Result: r.result, Rank: r.rank || '' })))

  return <>
    <PageHeader title="Results & report cards" description="Class results, ranks, remarks and printable report cards."
      action={<><ExamSelect exams={exams} value={examId} onChange={v => setSp(v ? { exam: v } : {}, { replace: true })} />
        {isAdmin && <Link className="secondary-button" to="/school/report-card-design"><Palette size={16} /> Design</Link>}</>} />
    <ErrorBox msg={listErr || err} /><OkBox msg={ok} />
    {!examId && <div className="panel empty-state">Choose an exam to see results.</div>}
    {d && <>
      {!isParent && <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
        {[['Students', `${s.complete} / ${s.students}`, 'all marks entered'], ['Pass %', s.passPercent == null ? '—' : s.passPercent + '%', `${s.passed} passed`], ['Class average', s.classAverage == null ? '—' : s.classAverage + '%', ''], ['Top scorer', s.highest ? s.highest.name : '—', s.highest ? s.highest.percentage + '%' : '']].map(([l, v, sub]) =>
          <div className="stat-card" key={l}><div className="stat-top">{l}</div><div className="stat-value" style={{ fontSize: 22 }}>{v}</div><div className="stat-bottom">{sub}</div></div>)}
      </div>}
      <section className="panel listing-panel">
        <div className="list-toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
          <Tabs value={tab} onChange={setTab} tabs={isParent ? [['results', 'Results']] : [['results', 'Results'], ['subjects', 'Subject summary'], ['remarks', 'Remarks']]} />
          {d.exam.classes.length > 1 && <select className="plain-input" value={d.exam.classId} onChange={e => setSp({ exam: examId, class: e.target.value }, { replace: true })}>
            {d.exam.classes.map(c => <option key={c._id} value={c._id}>{c.name}{c.section ? ` ${c.section}` : ''}</option>)}</select>}
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className={`status-pill ${d.exam.published ? 'active' : 'pending'}`}>{d.exam.published ? 'Published' : 'Not published'}</span>
            {isAdmin && d.exam.published && <button className="secondary-button" disabled={!!busy} onClick={unpublish}><Undo2 size={16} /> Unpublish</button>}
            {!d.exam.published && can('MARKS', 'edit') && <button className="primary-button" disabled={!!busy || marksMissing > 0} title={marksMissing ? `Enter all marks first (${marksMissing} missing in this class)` : ''} onClick={() => publish()}><Send size={16} /> Publish to parents</button>}
            {!d.exam.published && can('MARKS', 'edit') && marksMissing > 0 && <span className="muted-line" style={{ alignSelf: 'center' }}>Enter all marks to publish ({marksMissing} missing in this class)</span>}
            {!isParent && can('MARKS', 'view') && <Link className="secondary-button" to={`/school/marks?exam=${examId}&class=${d.exam.classId}`}>Enter marks</Link>}
            {!isParent && <button className="secondary-button" onClick={exportCsv}><Download size={16} /> Excel (CSV)</button>}
            {!isParent && <button className="secondary-button" disabled={!!busy} onClick={() => card(null, 'class')}><Download size={16} /> {busy === 'rcall' ? 'Preparing…' : 'All report cards'}</button>}
          </div>
        </div>
        {tab === 'results' && <div className="table-scroll"><table className="data-table">
          <thead><tr><th>Rank</th><th>Roll</th><th>Student</th>{d.schedule.map(x => <th key={x.subjectId} style={{ textAlign: 'center' }}>{x.subject}<br /><small>/{x.maxMarks}</small></th>)}<th>Total</th><th>%</th><th>Grade</th><th>Result</th><th /></tr></thead>
          <tbody>{d.results.map(r => <tr key={r.studentId}>
            <td><strong>{r.rank || '—'}</strong></td><td>{r.rollNo || '—'}</td><td><strong>{r.name}</strong></td>
            {r.subjects.map(x => <td key={x.subjectId} style={{ textAlign: 'center', color: x.absent || (x.marks !== null && !x.pass) ? '#c53030' : undefined, fontWeight: 600 }}>{x.absent ? 'AB' : x.marks ?? '—'}</td>)}
            <td><strong>{r.total}</strong>/{r.max}</td><td>{r.percentage}%</td><td><strong>{r.grade}</strong></td>
            <td><span className={`status-pill ${r.result === 'PASS' ? 'active' : r.result === 'FAIL' ? 'suspended' : 'pending'}`}>{r.result === 'INCOMPLETE' ? 'Marks missing' : r.result === 'PENDING' ? 'No marks' : r.result}</span></td>
            <td className="action-col">{r.entered > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button className="secondary-button" style={{ height: 32, fontSize: 12 }} disabled={!!busy} onClick={() => card(r.studentId, r.name)}>{busy === 'rc' + r.studentId ? '…' : 'Report card'}</button>
              {isParent && (r.parentAcknowledgement
                ? <span className="status-pill active">Acknowledged</span>
                : <button className="primary-button" style={{ height: 32, fontSize: 12 }} disabled={!!busy} onClick={() => acknowledge(r.studentId)}>{busy === 'ack' + r.studentId ? 'Saving…' : 'Acknowledge'}</button>)}
            </div>}</td>
          </tr>)}</tbody></table>{!d.results.length && <div className="empty-state">No students.</div>}</div>}
        {tab === 'subjects' && <div className="table-scroll"><table className="data-table"><thead><tr><th>Subject</th><th>Max</th><th>Entered</th><th>Absent</th><th>Below pass</th><th>Average</th><th>Highest</th></tr></thead>
          <tbody>{s.subjects.map(x => <tr key={x.subjectId}><td><strong>{x.subject}</strong></td><td>{x.maxMarks}</td><td>{x.entered}/{s.students}</td><td>{x.absent}</td><td style={{ color: x.failed ? '#c53030' : undefined }}>{x.failed}</td><td>{x.average ?? '—'}</td><td>{x.highest ?? '—'}</td></tr>)}</tbody></table></div>}
        {tab === 'remarks' && <div style={{ padding: 18 }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
            {can('MARKS', 'edit') && <button className="secondary-button" disabled={!!busy || !remarks} onClick={aiDraft}><Sparkles size={16} /> {busy === 'ai' ? 'Qivi is writing…' : 'AI: write empty remarks'}</button>}
            {can('MARKS', 'edit') && <button className="primary-button" disabled={!!busy || !remarks?.some(r => r.dirty)} onClick={saveRemarks}><Save size={16} /> Save remarks</button>}
            <span className="muted-line" style={{ alignSelf: 'center' }}>Remarks are printed on the report card.</span>
          </div>
          {!remarks ? <div className="empty-state">Loading…</div> : <div className="remarks-list">{remarks.map((r, i) => <div className="remark-row" key={r.studentId}>
            <div><strong>{r.name}</strong><small>{r.result === 'PENDING' ? 'No marks yet' : `${r.percentage}% · ${r.grade} · ${r.result === 'INCOMPLETE' ? 'marks missing' : r.result}`}</small></div>
            <textarea className="plain-input" rows={2} maxLength={300} disabled={!can('MARKS', 'edit')} value={r.remark} placeholder="Write a remark…" onChange={e => setRemarks(rs => rs.map((x, j) => j === i ? { ...x, remark: e.target.value, dirty: true } : x))} />
          </div>)}</div>}
        </div>}
      </section>
    </>}
  </>
}
