import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { capWords } from '../../utils/format'

// Several students of the class chosen in the same form (active students only). Writes studentIds; empty = whole class.
export default function ClassStudentsMulti({ values, setValues }) {
  const classId = values.classId, picked = (values.studentIds || []).map(String)
  const [students, setStudents] = useState(null), [q, setQ] = useState('')
  useEffect(() => {
    if (!classId) { setStudents(null); return }
    let live = true; setStudents(null)
    setValues(v => ({ ...v, studentIds: [] }))
    api(`/school/students?classId=${classId}&status=ACTIVE&limit=100`).then(r => live && setStudents(r.data.items)).catch(() => live && setStudents([]))
    return () => { live = false }
  }, [classId])   // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = id => setValues(v => { const cur = (v.studentIds || []).map(String); return { ...v, studentIds: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id] } })
  const shown = (students || []).filter(s => `${s.name} ${s.admissionNo || ''}`.toLowerCase().includes(q.trim().toLowerCase()))
  return <div className="field-label"><span>Students <small style={{ fontWeight: 400, color: '#64748b' }}>(tick the students; leave all unticked for the whole class)</small></span>
    {!classId ? <div className="plain-input" style={{ background: '#f4f7fc', display: 'flex', alignItems: 'center' }}>Choose a class first</div>
      : students === null ? <div className="plain-input" style={{ display: 'flex', alignItems: 'center' }}>Loading students…</div>
      : !students.length ? <span style={{ fontSize: 12, color: '#c65353' }}>No active students in this class.</span>
      : <div style={{ border: '1px solid #d5deea', borderRadius: 9, padding: 10 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
          <input className="plain-input" type="search" placeholder="Search name or admission no" value={q} onChange={e => setQ(e.target.value)} />
          <button type="button" className="text-link" onClick={() => setValues(v => ({ ...v, studentIds: [...new Set([...(v.studentIds || []).map(String), ...shown.map(s => String(s._id))])] }))}>Select all</button>
          <button type="button" className="text-link" onClick={() => setValues(v => ({ ...v, studentIds: [] }))}>Clear</button>
        </div>
        <div style={{ maxHeight: 220, overflowY: 'auto' }}>{shown.map(s => <label key={s._id} style={{ display: 'flex', gap: 9, alignItems: 'center', padding: '6px 4px', fontSize: 13, cursor: 'pointer' }}>
          <input type="checkbox" checked={picked.includes(String(s._id))} onChange={() => toggle(String(s._id))} />{capWords(s.name)}{s.admissionNo ? ` (${s.admissionNo})` : ''}</label>)}</div>
        <small style={{ color: '#475569' }}>{picked.length ? `${picked.length} student(s) selected` : `Whole class (${students.length} students)`}</small>
      </div>}
  </div>
}
