import { useEffect, useMemo, useState } from 'react'
import { api } from '../../api/client'
import { classLabel } from '../../utils/format'

const selectedIdsOf = values => (Array.isArray(values.studentIds) ? values.studentIds.map(String) : [])

export default function ParentStudentPicker({ values, setValues }) {
  const [classes, setClasses] = useState([])
  const [students, setStudents] = useState([])
  const [classChoice, setClassChoice] = useState('')
  const [sectionClassId, setSectionClassId] = useState('')
  const [error, setError] = useState('')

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
    Promise.all([
      fetchAll('/school/classes?limit=100'),
      fetchAll('/school/students?limit=100'),
    ]).then(([classResponse, studentItems]) => {
      if (!active) return
      setClasses(classResponse)
      setStudents(studentItems)
    }).catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [])

  const classChoices = useMemo(() => [...new Map(classes.map(item => [`${item.name}|${item.board}`, { key: `${item.name}|${item.board}`, name: item.name, board: item.board }])).values()].sort((a, b) => a.name.localeCompare(b.name) || a.board.localeCompare(b.board)), [classes])
  const classRecords = classes.filter(item => `${item.name}|${item.board}` === classChoice)
  const sections = classRecords.map(item => item)
  const availableClassIds = new Set(sectionClassId ? [String(sectionClassId)] : [])
  // Alumni / TC issued students and students already mapped to another parent cannot be picked (the server checks again).
  const otherParent = student => (student.parentIds || []).some(id => String(id) !== String(values._id || ''))
  const visibleStudents = students.filter(student => availableClassIds.has(String(student.classId))
    && ((student.status || 'ACTIVE') === 'ACTIVE' || selectedIdsOf(values).includes(String(student._id))))
  const selectedIds = Array.isArray(values.studentIds) ? values.studentIds.map(String) : []
  const selected = students.filter(student => selectedIds.includes(String(student._id)))

  const toggle = studentId => setValues(current => {
    const ids = (current.studentIds || []).map(String)
    const next = ids.includes(String(studentId)) ? ids.filter(id => id !== String(studentId)) : [...ids, String(studentId)]
    return { ...current, studentIds: next }
  })

  return <div className="field-label">
    <span>Children / students</span>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 10 }}>
      <label className="field-label">Class
        <select className="plain-input" value={classChoice} onChange={e => { setClassChoice(e.target.value); setSectionClassId('') }}>
          <option value="">Choose class</option>
          {classChoices.map(item => <option key={item.key} value={item.key}>{item.name} · {item.board}</option>)}
        </select>
      </label>
      <label className="field-label">Section
        <select className="plain-input" value={sectionClassId} disabled={!classChoice} onChange={e => setSectionClassId(e.target.value)}>
          <option value="">Choose section</option>
          {sections.map(item => <option key={item._id} value={item._id}>{item.section || 'A'}{sections.filter(row => (row.section || 'A') === (item.section || 'A')).length > 1 ? ` · ${String(item.academicYearId || '').slice(-5)}` : ''}</option>)}
        </select>
      </label>
    </div>
    {error && <span style={{ color: '#c65353', fontSize: 12 }}>{error}</span>}
    {classChoice && sectionClassId && <div style={{ maxHeight: 190, overflowY: 'auto', border: '1px solid #dbe3ee', borderRadius: 8, padding: 8 }}>
      {visibleStudents.length ? visibleStudents.map(student => <label key={student._id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 4px', fontSize: 13 }}>
        <input type="checkbox" checked={selectedIds.includes(String(student._id))} disabled={!selectedIds.includes(String(student._id)) && otherParent(student)} onChange={() => toggle(student._id)} />
        <span>{student.name}{student.admissionNo ? ` (${student.admissionNo})` : ''}{!selectedIds.includes(String(student._id)) && otherParent(student) ? <small style={{ color: '#94a3b8' }}> · already mapped to another parent</small> : ''}</span>
      </label>) : <span style={{ color: '#64748b', fontSize: 12 }}>No students are listed for this class and section.</span>}
    </div>}
    <span style={{ color: '#64748b', fontSize: 12 }}>{selected.length} student{selected.length === 1 ? '' : 's'} selected{selected.length ? `: ${selected.map(student => `${student.name} · ${classLabel(classes.find(item => String(item._id) === String(student.classId)))}`).join(', ')}` : ''}</span>
  </div>
}
