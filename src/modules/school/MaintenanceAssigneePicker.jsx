import { useEffect } from 'react'

const CATEGORIES = [['OFFICE_STAFF', 'Office Staff'], ['TEACHER', 'Teaching Staff']]

export default function MaintenanceAssigneePicker({ values, setValues, lookups }) {
  const staff = lookups['all-staff'] || []
  const current = staff.find(item => String(item._id) === String(values.assignedStaffId))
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
