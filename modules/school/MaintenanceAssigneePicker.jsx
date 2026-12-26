import { useEffect, useState } from 'react'
import { api } from '../../api/client'

const CATEGORIES = [['OFFICE_STAFF', 'Office Staff'], ['TEACHER', 'Teaching Staff']]

export default function MaintenanceAssigneePicker({ values, setValues, lookups }) {
  // Only staff who can take a job today: not Relieved and not absent in today's staff attendance (the server checks again).
  const [available, setAvailable] = useState(null)
  useEffect(() => { api('/school/maintenance/available-staff').then(r => setAvailable(r.data.items || [])).catch(() => setAvailable(null)) }, [])
  const everyone = lookups['all-staff'] || []
  const current = everyone.find(item => String(item._id) === String(values.assignedStaffId))
  const staff = available === null ? everyone.filter(item => item.employmentStatus !== 'RELIEVED')
    : [...available, ...(current && !available.some(item => String(item._id) === String(current._id)) ? [current] : [])]
  const category = values.assigneeCategory || (current?.staffCategory === 'OFFICE_STAFF' ? 'OFFICE_STAFF' : current ? 'TEACHER' : '')

  useEffect(() => {
    if (!values.assigneeCategory && category) setValues(currentValues => ({ ...currentValues, assigneeCategory: category }))
  }, [category, values.assigneeCategory, setValues])

  const filtered = staff.filter(item => (item.staffCategory || 'TEACHER') === category)
  return <div className="field-label">
    <span>Assign to</span>
    <select className="plain-input" value={category} onChange={event => setValues(currentValues => ({
      ...currentValues,
      assigneeCategory: event.target.value,
      assignedStaffId: '',
    }))}>
      <option value="">Choose staff category</option>
      {CATEGORIES.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
    </select>
    <select className="plain-input" value={values.assignedStaffId || ''} disabled={!category} onChange={event => setValues(currentValues => ({ ...currentValues, assignedStaffId: event.target.value }))}>
      <option value="">{category ? `Select ${category === 'OFFICE_STAFF' ? 'office' : 'teaching'} staff` : 'Choose a category first'}</option>
      {filtered.map(item => <option key={item._id} value={item._id}>{item.name}{item.staffId ? ` (${item.staffId})` : ''}</option>)}
    </select>
  </div>
}
