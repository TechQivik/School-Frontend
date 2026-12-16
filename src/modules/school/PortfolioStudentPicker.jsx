import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { capWords, classLabel } from '../../utils/format'

export default function PortfolioStudentPicker({ values, setValues, lookups }) {
  const [students, setStudents] = useState(null)
  const [error, setError] = useState('')
  const classId = values.classId
  useEffect(() => {
    if (!classId) { setStudents(null); setError(''); return undefined }
    let active = true
    setStudents(null)
    setError('')
    const fetchAll = async () => {
      const items = []
      let page = 1, pages = 1
      while (page <= pages) {
        const response = await api(`/school/students?classId=${encodeURIComponent(classId)}&status=ACTIVE&limit=100&page=${page}`)
        items.push(...response.data.items)
        pages = response.data.pagination?.pages || 1
        page++
      }
      return items
    }
    fetchAll()
      .then(items => active && setStudents(items))
      .catch(e => { if (active) { setStudents([]); setError(e.message) } })
    return () => { active = false }
  }, [classId])
  const classes = lookups.classes || []
  const student = (lookups['students-all'] || []).find(item => String(item._id) === String(values.studentId))
  if (values._id) return <label className="field-label"><span>Student</span><div className="plain-input" style={{ background: '#f4f7fc' }}>{classLabel(classes.find(item => String(item._id) === String(classId)))} · {student ? `${capWords(student.name)} (${student.admissionNo})` : '—'}</div></label>
  return <label className="field-label">
    <span>Class and student<span style={{ color: '#c65353' }}> *</span></span>
    <select className="plain-input" value={classId || ''} onChange={event => setValues(current => ({ ...current, classId: event.target.value, studentId: '' }))}>
      <option value="">Select a class</option>{classes.map(item => <option key={item._id} value={item._id}>{classLabel(item)}</option>)}
    </select>
    {error && <span style={{ color: '#c53030', fontSize: 12 }}>{error}</span>}
    {!classId ? <select className="plain-input" disabled><option>Choose a class first.</option></select>
      : students === null ? <select className="plain-input" disabled><option>Loading students…</option></select>
        : <select className="plain-input" value={values.studentId || ''} onChange={event => setValues(current => ({ ...current, studentId: event.target.value }))}>
          <option value="">Select a student</option>
          {students.map(item => <option key={item._id} value={item._id}>{capWords(item.name)}{item.admissionNo ? ` (${item.admissionNo})` : ''}</option>)}
        </select>}
    {classId && !classes.some(item => item._id === classId) && <span style={{ color: '#c53030', fontSize: 12 }}>Selected class is unavailable.</span>}
  </label>
}
