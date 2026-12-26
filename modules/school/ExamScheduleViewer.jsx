import { capWords, classLabel, fmtTime } from '../../utils/format'

const fmt = v => v ? new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

// Examinations → View: exam details and the subject timetable as a table (instead of one long line in the list).
export default function ExamScheduleViewer({ values, lookups }) {
  const subjects = lookups.subjects || [], classes = lookups.classes || []
  const ids = values.classIds?.length ? values.classIds : values.classId ? [values.classId] : []
  const rows = [...(values.schedule || [])].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || String(a.startTime || '').localeCompare(String(b.startTime || '')))
  return <div>
    <div className="exam-view-head">
      <div><span>Exam</span><strong>{values.name || '—'}</strong></div>
      <div><span>Classes</span><strong>{ids.map(id => classLabel(classes.find(c => c._id === id))).filter(Boolean).join(', ') || '—'}</strong></div>
      <div><span>Term</span><strong>{values.term || '—'}</strong></div>
      <div><span>Dates</span><strong>{fmt(values.startDate)} – {fmt(values.endDate)}</strong></div>
      <div><span>Status</span><strong>{values.published ? 'Results published' : 'Not published'}</strong></div>
    </div>
    <div className="table-scroll"><table className="data-table">
      <thead><tr><th>S.No</th><th>Subject</th><th>Date</th><th>Time</th><th>Max marks</th><th>Min marks</th></tr></thead>
      <tbody>{rows.map((row, i) => <tr key={i}><td>{i + 1}</td><td><strong>{capWords(subjects.find(s => s._id === row.subjectId)?.name || 'Subject')}</strong></td><td>{fmt(row.date)}</td>
        <td>{row.startTime && row.endTime ? `${fmtTime(row.startTime).replace(' ', '')}-${fmtTime(row.endTime).replace(' ', '')}` : '—'}</td><td>{row.maxMarks ?? '—'}</td><td>{row.passMarks ?? '—'}</td></tr>)}</tbody>
    </table>{!rows.length && <div className="empty-state">No subjects added to this exam yet.</div>}</div>
  </div>
}
