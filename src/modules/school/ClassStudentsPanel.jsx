import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { capWords } from '../../utils/format'

export default function ClassStudentsPanel({ values }) {
  const [students, setStudents] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const load = async () => {
      const items = []
      let page = 1, pages = 1
      while (page <= pages) {
        const response = await api(`/school/students?classId=${encodeURIComponent(values.classId)}&limit=100&page=${page}`)
        items.push(...response.data.items)
        pages = response.data.pagination?.pages || 1
        page++
      }
      return items
    }
    load().then(items => active && setStudents(items)).catch(e => active && setError(e.message))
    return () => { active = false }
  }, [values.classId])

  if (error) return <div className="warn-text">{error}</div>
  if (students === null) return <div className="empty-state">Loading students…</div>
  if (!students.length) return <div className="empty-state">No students are assigned to this class yet.</div>
  return <div className="table-scroll"><table className="data-table">
    <thead><tr><th>Admission No.</th><th>Student</th><th>Roll No.</th><th>Parent</th><th>Parent mobile</th><th>Status</th></tr></thead>
    <tbody>{students.map(student => <tr key={student._id}>
      <td>{student.admissionNo || '—'}</td>
      <td><strong>{capWords(student.name)}</strong></td>
      <td>{student.rollNo || '—'}</td>
      <td>{capWords(student.parentName) || '—'}</td>
      <td>{student.parentPhone || '—'}</td>
      <td>{student.status || 'ACTIVE'}</td>
    </tr>)}</tbody>
  </table></div>
}
