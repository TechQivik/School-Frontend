import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { capWords, classLabel } from '../../utils/format'

// Class -> Student (active students only: TC issued and alumni are not offered).
// Writes classId and studentId into the form. When editing an existing record the student is fixed.
export default function ClassStudentPicker({ values, setValues, lookups }) {
  const classes = lookups.classes, years = lookups['academic-years'] || []
  const classId = values.classId, studentId = values.studentId, locked = !!values._id
  const [students, setStudents] = useState(null)
  const set = patch => setValues(s => ({ ...s, ...patch }))
  useEffect(() => {
    if (locked || !classId) { setStudents(null); return }
    let live = true; setStudents(null)
    api(`/school/students?classId=${classId}&status=ACTIVE&limit=100`).then(r => live && setStudents(r.data.items)).catch(() => live && setStudents([]))
    return () => { live = false }
  }, [classId, locked])
  const yearOf = c => years.find(y => y._id === c.academicYearId)?.name
  const clsText = c => `${classLabel(c)}${yearOf(c) ? ` · ${yearOf(c)}` : ''}`

  if (locked) {
    const c = classes?.find(x => x._id === classId), s = (lookups['students-all'] || lookups.students || []).find(x => x._id === studentId)
    return <div className="field-label"><span>Student</span><div className="plain-input" style={{ display: 'flex', alignItems: 'center', background: '#f4f7fc' }}>{s ? `${capWords(s.name)} (${s.admissionNo})` : '—'}{c ? ` · ${classLabel(c)}` : ''}</div></div>
  }
  const hint = t => <span style={{ fontSize: 11, color: '#c65353', fontWeight: 500 }}>{t}</span>
  return <>
    <label className="field-label"><span>Class<span style={{ color: '#c65353' }}> *</span></span>
      {classes === undefined ? <select className="plain-input" disabled><option>Loading…</option></select>
        : !classes.length ? hint('No classes yet. Add one in "Classes & boards" first.')
          : <select className="plain-input" value={classId || ''} onChange={e => set({ classId: e.target.value, studentId: '' })}><option value="">Select</option>{classes.map(c => <option key={c._id} value={c._id}>{clsText(c)}</option>)}</select>}</label>
    {classId && <label className="field-label"><span>Student<span style={{ color: '#c65353' }}> *</span></span>
      {students === null ? <select className="plain-input" disabled><option>Loading students…</option></select>
        : !students.length ? hint('No active students in this class.')
          : <select className="plain-input" value={studentId || ''} onChange={e => set({ studentId: e.target.value })}><option value="">Select</option>{students.map(s => <option key={s._id} value={s._id}>{capWords(s.name)} ({s.admissionNo})</option>)}</select>}</label>}
  </>
}
