import { useEffect } from 'react'
import { capWords } from '../../utils/format'

export default function HomeworkTeacherPicker({ values, setValues, lookups }) {
  const cls = (lookups.classes || []).find(item => item._id === values.classId)
  const subject = (lookups.subjects || []).find(item => item._id === values.subjectId)
  const teacherId = subject?.teacherId || cls?.classTeacherId
  const teacher = (lookups.teachers || []).find(item => item._id === teacherId)

  useEffect(() => {
    if (values.subjectId && lookups.subjects && cls && subject?.classId && subject.classId !== cls._id) {
      setValues(current => ({ ...current, subjectId: '', assignedTeacherId: '' }))
    }
  }, [values.subjectId, lookups.subjects, cls, subject, setValues])

  useEffect(() => {
    if (teacherId && values.assignedTeacherId !== teacherId) setValues(current => ({ ...current, assignedTeacherId: teacherId }))
    if (!teacherId && values.assignedTeacherId) setValues(current => ({ ...current, assignedTeacherId: '' }))
  }, [teacherId, values.assignedTeacherId, setValues])

  return <label className="field-label">
    <span>Assigned teacher<span style={{ color: '#c65353' }}> *</span></span>
    {!values.classId ? <div className="plain-input">Choose a class first.</div>
      : values.subjectId && !subject ? <div className="plain-input">Loading subject assignment…</div>
        : !teacherId ? <div className="plain-input">Assign a teacher to this class or subject first.</div>
          : <div className="plain-input" style={{ background: '#f4f7fc' }}>{teacher ? capWords(teacher.name) : 'Loading teacher…'}</div>}
  </label>
}
