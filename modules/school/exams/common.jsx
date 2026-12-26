import { useEffect, useState } from 'react'
import { api } from '../../../api/client'
import { useTenant } from '../../../components/common/ui'
import { useAuth } from '../../../context/AuthContext'
import { isSchoolAdminAccount } from '../../../utils/roles'

/** Exams with class names, newest first. */
export function useExams() {
  const [exams, setExams] = useState(null), [err, setErr] = useState('')
  useEffect(() => {
    Promise.all([api('/school/exams?limit=100'), api('/school/classes?limit=100')]).then(([e, c]) => {
      const cls = new Map(c.data.items.map(x => [x._id, `${x.name}${x.section ? ' ' + x.section : ''}`]))
      setExams(e.data.items.map(x => ({ ...x, className: (x.classIds?.length ? x.classIds : [x.classId]).map(id => cls.get(id)).filter(Boolean).join(', ') })).sort((a, b) => String(b.startDate || b.createdAt).localeCompare(String(a.startDate || a.createdAt))))
    }).catch(x => { setErr(x.message); setExams([]) })
  }, [])
  return { exams, err }
}

/** can('MARKS','edit') – School Admin follows the Super Admin's setting, teachers the School Admin's. */
export function useCan() {
  const t = useTenant(), { user } = useAuth()
  return (m, a) => {
    const p = t?.permissions?.[m]
    if (isSchoolAdminAccount(user)) return !p || p.includes(a)
    return !!p && p.includes(a)
  }
}

export function ExamSelect({ exams, value, onChange }) {
  if (!exams) return <select className="plain-input" disabled><option>Loading exams…</option></select>
  return <select className="plain-input" style={{ minWidth: 260 }} value={value} onChange={e => onChange(e.target.value)}>
    <option value="">Choose an exam…</option>
    {exams.map(e => <option key={e._id} value={e._id}>{e.name}{e.className ? ` – ${e.className}` : ''}{e.published ? ' (published)' : ''}</option>)}
  </select>
}

export const Tabs = ({ tabs, value, onChange }) => <div className="seg-tabs">{tabs.map(([k, l]) => <button key={k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}</button>)}</div>
