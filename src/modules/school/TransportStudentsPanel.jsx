import { useEffect, useState } from 'react'
import { api } from '../../api/client'

export default function TransportStudentsPanel({ values }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    api(`/school/transport-routes/${values.routeId}/students`).then(response => active && setData(response.data)).catch(e => active && setError(e.message))
    return () => { active = false }
  }, [values.routeId])
  if (error) return <div className="form-error">{error}</div>
  if (!data) return <div className="field-label"><span>Students on this route</span><div className="plain-input">Loading students…</div></div>
  return <div className="field-label">
    <span>{data.route.name} · {data.items.length} active student(s)</span>
    <div className="table-scroll" style={{ maxHeight: 360 }}>
      <table className="data-table"><thead><tr><th>Student</th><th>Admission no.</th><th>Class</th><th>Parent contact</th></tr></thead>
        <tbody>{data.items.map(student => <tr key={student._id}><td>{student.name}</td><td>{student.admissionNo || '—'}</td><td>{student.className || '—'}</td><td>{student.parentPhone || '—'}</td></tr>)}</tbody>
      </table>
    </div>
    {!data.items.length && <div className="plain-input">No active students are assigned to this route.</div>}
  </div>
}
