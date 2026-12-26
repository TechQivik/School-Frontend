import { useEffect, useMemo, useState } from 'react'
import { api } from '../../api/client'
import { capWords, classLabel } from '../../utils/format'

export default function BulkInvoicePicker({ values, setValues }) {
  const [classes, setClasses] = useState([])
  const [students, setStudents] = useState([])
  const [error, setError] = useState('')
  const classIds = (values.classIds || []).map(String)
  const studentIds = (values.studentIds || []).map(String)

  useEffect(() => {
    let active = true
    const fetchAll = async path => {
      const items = []
      let page = 1, pages = 1
      while (page <= pages) {
        const response = await api(`${path}&page=${page}`)
        items.push(...response.data.items)
        pages = response.data.pagination?.pages || 1
        page++
      }
      return items
    }
    fetchAll('/school/classes?limit=100').then(items => active && setClasses(items)).catch(e => active && setError(e.message))
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!classIds.length) { setStudents([]); return undefined }
    let active = true
    const fetchAll = async classId => {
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
    Promise.all(classIds.map(fetchAll)).then(results => active && setStudents(results.flat())).catch(e => active && setError(e.message))
    return () => { active = false }
  }, [classIds.join(',')])

  const selectedStudents = useMemo(() => students.filter(student => studentIds.includes(String(student._id))), [students, studentIds.join(',')])
  const toggleClass = id => setValues(current => {
    const selected = (current.classIds || []).map(String)
    const next = selected.includes(String(id)) ? selected.filter(value => value !== String(id)) : [...selected, String(id)]
    return { ...current, classIds: next, studentIds: [] }
  })
  const toggleStudent = id => setValues(current => {
    const selected = (current.studentIds || []).map(String)
    const next = selected.includes(String(id)) ? selected.filter(value => value !== String(id)) : [...selected, String(id)]
    return { ...current, studentIds: next }
  })

  return <div className="field-label">
    <span>Classes and students<span style={{ color: '#c65353' }}> *</span></span>
    <div style={{ border: '1px solid #dbe3ee', borderRadius: 8, padding: 10, maxHeight: 180, overflowY: 'auto' }}>
      {!classes.length ? <span style={{ color: '#64748b', fontSize: 12 }}>Loading classes…</span> : classes.map(cls =>
        <label key={cls._id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 2px', fontSize: 13 }}>
          <input type="checkbox" checked={classIds.includes(String(cls._id))} onChange={() => toggleClass(cls._id)} />
          {classLabel(cls)}
        </label>)}
    </div>
    {classIds.length > 0 && <div style={{ border: '1px solid #dbe3ee', borderRadius: 8, padding: 10, maxHeight: 220, overflowY: 'auto' }}>
      {!students.length ? <span style={{ color: '#64748b', fontSize: 12 }}>Loading students or no active students in these classes.</span> : students.map(student => {
        const cls = classes.find(item => String(item._id) === String(student.classId))
        return <label key={student._id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 2px', fontSize: 13 }}>
          <input type="checkbox" checked={studentIds.includes(String(student._id))} onChange={() => toggleStudent(student._id)} />
          {capWords(student.name)}{student.admissionNo ? ` (${student.admissionNo})` : ''}{cls ? ` · ${classLabel(cls)}` : ''}
        </label>
      })}</div>}
    {error && <span style={{ color: '#c65353', fontSize: 12 }}>{error}</span>}
    <span style={{ color: '#64748b', fontSize: 12 }}>{classIds.length} class(es) · {selectedStudents.length} student(s) selected</span>
  </div>
}
