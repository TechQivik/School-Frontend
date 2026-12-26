import { useMemo, useState } from 'react'
import { classLabel } from '../../utils/format'

export default function SessionStudentMapping({ values, setValues, lookups }) {
  const [query, setQuery] = useState('')
  const classes = lookups.classes || []
  const students = lookups['students-all'] || []
  const classIds = (values.classIds || []).map(String)
  const selectedIds = (values.studentIds || []).map(String)
  // only active students (TC issued / alumni cannot join a session)
  const availableStudents = useMemo(() => students.filter(student => classIds.includes(String(student.classId)) && (student.status || 'ACTIVE') === 'ACTIVE'), [students, classIds.join('|')])
  const search = query.trim().toLowerCase()

  const toggleClass = id => {
    const nextClassIds = classIds.includes(id) ? classIds.filter(value => value !== id) : [...classIds, id]
    const nextStudents = students.filter(student => nextClassIds.includes(String(student.classId)) && selectedIds.includes(String(student._id))).map(student => String(student._id))
    setValues(current => ({ ...current, classIds: nextClassIds, studentIds: nextStudents }))
  }
  const toggleStudent = id => setValues(current => {
    const selected = (current.studentIds || []).map(String)
    return { ...current, studentIds: selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id] }
  })
  const selectVisible = () => {
    const visibleIds = availableStudents.filter(student => `${student.name} ${student.admissionNo || ''}`.toLowerCase().includes(search)).map(student => String(student._id))
    setValues(current => ({ ...current, studentIds: [...new Set([...(current.studentIds || []).map(String), ...visibleIds])] }))
  }

  return <div className="field-label">
    <span>Classes and enrolled students<span style={{ color: '#c65353' }}> *</span></span>
    {!classes.length
      ? <div className="empty-state">Add classes before setting up extra sessions.</div>
      : <div style={{ border: '1px solid #d5deea', borderRadius: 9, padding: 12, background: '#fff' }}>
        <strong style={{ fontSize: 12, color: '#334155' }}>Select classes / sections</strong>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '8px 0 14px' }}>
          {classes.map(cls => {
            const id = String(cls._id)
            return <label key={id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 10px', border: '1px solid #d5deea', borderRadius: 8 }}>
              <input type="checkbox" checked={classIds.includes(id)} onChange={() => toggleClass(id)} />
              {classLabel(cls)}
            </label>
          })}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <strong style={{ fontSize: 12, color: '#334155' }}>{selectedIds.length} student(s) selected</strong>
          <button type="button" className="text-link" disabled={!availableStudents.length} onClick={selectVisible}>Select visible students</button>
        </div>
        {classIds.length > 0 && <>
          <input className="plain-input" type="search" placeholder="Search students by name or admission number" value={query} onChange={event => setQuery(event.target.value)} style={{ marginTop: 8 }} />
          <div style={{ maxHeight: 220, overflowY: 'auto', marginTop: 8, borderTop: '1px solid #edf1f6' }}>
            {availableStudents.filter(student => `${student.name} ${student.admissionNo || ''}`.toLowerCase().includes(search)).map(student => {
              const id = String(student._id)
              const cls = classes.find(item => String(item._id) === String(student.classId))
              return <label key={id} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '7px 8px', cursor: 'pointer', fontSize: 13 }}>
                <input type="checkbox" checked={selectedIds.includes(id)} onChange={() => toggleStudent(id)} />
                <span>{student.name}{student.admissionNo ? ` (${student.admissionNo})` : ''} · {classLabel(cls)}</span>
              </label>
            })}
            {!availableStudents.length && <div style={{ padding: 10, color: '#64748b', fontSize: 12 }}>No active students are in the selected classes.</div>}
          </div>
        </>}
      </div>}
  </div>
}
