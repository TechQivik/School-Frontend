import { useEffect, useMemo, useState } from 'react'
import { Eye, Plus, Save, Trash2, Upload } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import { ErrorBox, NoAccess, OkBox, usePerm } from '../../components/common/ui'
import { api } from '../../api/client'
import { capWords, classLabel } from '../../utils/format'
import { useConfirm } from '../../components/common/ConfirmProvider'
import BulkImportPanel from './BulkImportPanel'

const TIMETABLE_BULK_FIELDS = [
  ['classId', 'Class', 'ref', 'classes', '*'],
  ['day', 'Day (1=Mon … 7=Sun)', 'number', null, '*'],
  ['period', 'Period (1–12)', 'number', null, '*'],
  ['startTime', 'Start time (HH:MM)', 'time', null, '*'],
  ['endTime', 'End time (HH:MM)', 'time', null, '*'],
  ['subjectId', 'Subject', 'ref', 'subjects', '*'],
]

const TIMETABLE_BULK_CONFIG = {
  key: 'timetable',
  title: 'Timetable',
  confirmImport: 'This replaces the complete weekly timetable for each class included in the CSV. Continue?',
  confirmTitle: 'Replace class timetables',
  confirmLabel: 'Replace timetables',
  importRows: async records => {
    const groups = new Map()
    records.forEach(record => {
      const { classId, ...entry } = record.payload
      groups.set(classId, [...(groups.get(classId) || []), { line: record.line, entry }])
    })
    let success = 0
    const failures = []
    for (const [classId, rows] of groups) {
      try {
        await api(`/school/timetable/class/${classId}`, { method: 'PUT', body: { items: rows.map(row => row.entry) } })
        success += rows.length
      } catch (error) {
        failures.push(...rows.map(row => `Row ${row.line}: ${error.message}`))
      }
    }
    return { success, failures }
  },
  validate: row => !Number.isInteger(row.day) || row.day < 1 || row.day > 7
    ? 'Day must be a number from 1 to 7.'
    : !Number.isInteger(row.period) || row.period < 1 || row.period > 12
      ? 'Period must be a number from 1 to 12.'
      : !row.startTime || !row.endTime || row.endTime <= row.startTime
        ? 'Enter valid times; end time must be after start time.'
        : '',
}

const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [7, 'Sun']]
const TIME_PRESETS = [['08:00', '08:45'], ['08:45', '09:30'], ['09:45', '10:30'], ['10:30', '11:15'], ['11:30', '12:15'], ['13:00', '13:45'], ['13:45', '14:30'], ['14:30', '15:15'], ['15:15', '16:00'], ['16:00', '16:45'], ['16:45', '17:30'], ['17:30', '18:15']]
const blankPeriods = count => Array.from({ length: count }, (_, index) => ({ period: index + 1, startTime: TIME_PRESETS[index]?.[0] || '', endTime: TIME_PRESETS[index]?.[1] || '', days: {} }))

async function fetchAll(path) {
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

export default function TimetablePage() {
  const confirm = useConfirm()
  const { loaded, can } = usePerm('TIMETABLE')
  const [classes, setClasses] = useState([])
  const [subjects, setSubjects] = useState([])
  const [teachers, setTeachers] = useState([])
  const [classId, setClassId] = useState('')
  const [periods, setPeriods] = useState(blankPeriods(8))
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [viewFormat, setViewFormat] = useState(false)
  const editable = can('edit')

  useEffect(() => {
    Promise.all([fetchAll('/school/classes?limit=100'), fetchAll('/school/subjects?limit=100'), fetchAll('/school/teachers?limit=100')])
      .then(([cls, subs, teacherList]) => { setClasses(cls); setSubjects(subs); setTeachers(teacherList); if (cls.length) setClassId(cls[0]._id) })
      .catch(error => setErr(error.message))
  }, [])

  useEffect(() => {
    if (!classId) return
    let active = true
    setLoading(true); setErr(''); setOk('')
    api(`/school/timetable/class/${classId}`)
      .then(response => {
        if (!active) return
        const items = response.data.items || []
        const count = Math.max(8, ...items.map(item => Number(item.period) || 0))
        const rows = blankPeriods(count)
        const initializedTimes = new Set()
        for (const item of items) {
          const row = rows[item.period - 1]
          if (!row) continue
          if (!initializedTimes.has(item.period)) {
            row.startTime = item.startTime || ''
            row.endTime = item.endTime || ''
            initializedTimes.add(item.period)
          }
          if (!row.days[item.day]) {
            row.days[item.day] = { subjectId: String(item.subjectId || '') }
          }
        }
        setPeriods(rows); setDirty(false)
      })
      .catch(error => active && setErr(error.message))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [classId])

  const availableSubjects = useMemo(() => subjects.filter(subject => !subject.classId || String(subject.classId) === String(classId)), [subjects, classId])
  const teacherById = useMemo(() => new Map(teachers.map(teacher => [String(teacher._id), teacher.name])), [teachers])
  const updatePeriod = (periodIndex, patch) => {
    setPeriods(current => current.map((row, index) => index === periodIndex ? { ...row, ...patch } : row))
    setDirty(true); setOk('')
  }
  const updateCell = (periodIndex, day, subjectId) => {
    const selected = availableSubjects.find(subject => String(subject._id) === String(subjectId))
    const row = periods[periodIndex]
    updatePeriod(periodIndex, { days: { ...row.days, [day]: subjectId ? { subjectId, teacherId: selected?.teacherId || '' } : undefined } })
  }
  const setClass = async nextId => {
    if (dirty && !(await confirm('Discard unsaved timetable changes?', { title: 'Unsaved timetable changes', confirmLabel: 'Discard changes', destructive: true }))) return
    setClassId(nextId)
  }
  const addPeriod = () => {
    if (periods.length >= 12) return
    setPeriods(current => [...current, ...blankPeriods(1).map((row, index) => ({ ...row, period: current.length + index + 1 }))])
    setDirty(true)
  }
  const removePeriod = index => {
    setPeriods(current => current.filter((_, i) => i !== index).map((row, i) => ({ ...row, period: i + 1 })))
    setDirty(true)
  }
  const save = async () => {
    const entries = periods.flatMap(row => DAYS.flatMap(([day]) => {
      const cell = row.days[day]
      if (!cell?.subjectId) return []
      return [{ day, period: row.period, startTime: row.startTime, endTime: row.endTime, subjectId: cell.subjectId }]
    }))
    const invalid = periods.find(row => DAYS.some(([day]) => row.days[day]?.subjectId) && (!row.startTime || !row.endTime || row.endTime <= row.startTime))
    if (invalid) { setErr(`Period ${invalid.period} needs a valid start and end time.`); return }
    if (!entries.length && !(await confirm('This will clear the timetable for this class. Continue?', { title: 'Clear class timetable', confirmLabel: 'Clear timetable', destructive: true }))) return
    setSaving(true); setErr(''); setOk('')
    try {
      const response = await api(`/school/timetable/class/${classId}`, { method: 'PUT', body: { items: entries } })
      setOk(response.message); setDirty(false)
    } catch (error) { setErr(error.message) } finally { setSaving(false) }
  }

  if (loaded && !can('view')) return <><PageHeader title="Timetable" description="" /><NoAccess what="Timetable" /></>
  return <>
    <PageHeader title="Class timetable" description="Build a complete weekly timetable for a class in one grid." action={<div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <select className="plain-input" value={classId} onChange={event => setClass(event.target.value)} disabled={!classes.length || loading}>
        {!classes.length && <option value="">Loading classes…</option>}
        {classes.map(cls => <option key={cls._id} value={cls._id}>{classLabel(cls)}</option>)}
      </select>
      {viewFormat
        ? editable && <button className="secondary-button" disabled={saving || loading} onClick={() => setViewFormat(false)}>Edit grid</button>
        : <button className="secondary-button" disabled={saving || loading || dirty} onClick={() => setViewFormat(true)}><Eye size={15} /> View format</button>}
      {editable && <button className="secondary-button" disabled={saving || loading} onClick={() => setBulkOpen(open => !open)}><Upload size={15} /> Bulk upload</button>}
      {editable && <button className="primary-button" disabled={saving || loading || !dirty} onClick={save}><Save size={16} /> {saving ? 'Saving…' : 'Save timetable'}</button>}
    </div>} />
    <ErrorBox msg={err} /><OkBox msg={ok} />
    {bulkOpen && <BulkImportPanel cfg={TIMETABLE_BULK_CONFIG} fields={TIMETABLE_BULK_FIELDS} lookups={{ classes, subjects }} branches={[]} onComplete={() => { setDirty(false); setOk('Timetables imported.'); if (classId) api(`/school/timetable/class/${classId}`).then(response => { const items = response.data.items || [], count = Math.max(8, ...items.map(item => Number(item.period) || 0)), rows = blankPeriods(count); for (const item of items) { const row = rows[item.period - 1]; if (row && !row.days[item.day]) { row.startTime = item.startTime || ''; row.endTime = item.endTime || ''; row.days[item.day] = { subjectId: String(item.subjectId || '') } } } setPeriods(rows) }).catch(error => setErr(error.message)) }} onClose={() => setBulkOpen(false)} />}
    {!editable && can('view') && <div className="warn-text" style={{ marginBottom: 12 }}>You have view-only timetable access.</div>}
    {classes.length > 0 && <section className="panel listing-panel">
      <div className="panel-heading"><div><h3>{classLabel(classes.find(cls => cls._id === classId))}</h3><p>Set period times once, then choose a subject for each day.</p></div>
        {editable && <button className="secondary-button" disabled={periods.length >= 12 || loading} onClick={addPeriod}><Plus size={15} /> Add period</button>}
      </div>
      {loading ? <div className="empty-state">Loading timetable…</div> : viewFormat ? <div className="table-scroll">
        <table className="data-table" style={{ minWidth: 1050 }}>
          <thead><tr><th>Period</th><th>Time</th>{DAYS.map(([day, label]) => <th key={day}>{label}</th>)}</tr></thead>
          <tbody>{periods.map(row => <tr key={row.period}>
            <td><strong>Period {row.period}</strong></td>
            <td>{row.startTime && row.endTime ? `${row.startTime} – ${row.endTime}` : '—'}</td>
            {DAYS.map(([day]) => {
              const cell = row.days[day]
              const subject = availableSubjects.find(item => String(item._id) === String(cell?.subjectId))
              const teacherId = subject?.teacherId && typeof subject.teacherId === 'object' ? subject.teacherId._id : subject?.teacherId
              return <td key={day} style={{ minWidth: 140 }}>
                {subject ? <><strong>{capWords(subject.name)}</strong><br /><small>{teacherById.get(String(teacherId)) || (teacherId ? 'Teacher assigned' : 'Teacher not assigned')}</small></> : '—'}
              </td>
            })}
          </tr>)}</tbody>
        </table>
      </div> : <div className="table-scroll">
        <table className="data-table" style={{ minWidth: 1050 }}>
          <thead><tr><th>Period</th><th>Start</th><th>End</th>{DAYS.map(([day, label]) => <th key={day}>{label}</th>)}{editable && <th />}</tr></thead>
          <tbody>{periods.map((row, index) => <tr key={row.period}>
            <td><strong>Period {row.period}</strong></td>
            <td><input className="plain-input" type="time" value={row.startTime} disabled={!editable} onChange={event => updatePeriod(index, { startTime: event.target.value })} /></td>
            <td><input className="plain-input" type="time" value={row.endTime} disabled={!editable} onChange={event => updatePeriod(index, { endTime: event.target.value })} /></td>
            {DAYS.map(([day]) => {
              const cell = row.days[day]
              const assignedTeacher = subjects.find(subject => String(subject._id) === String(cell?.subjectId))?.teacherId
              const teacher = assignedTeacher && typeof assignedTeacher === 'object' ? assignedTeacher._id : assignedTeacher
              return <td key={day} style={{ minWidth: 150 }}>
                <select className="plain-input" value={cell?.subjectId || ''} disabled={!editable} onChange={event => updateCell(index, day, event.target.value)}>
                  <option value="">— Free —</option>
                  {availableSubjects.map(subject => <option key={subject._id} value={subject._id}>{capWords(subject.name)}</option>)}
                </select>
                {cell?.subjectId && <small style={{ color: '#64748b' }}>{teacher ? 'Teacher assigned' : 'No teacher assigned'}</small>}
              </td>
            })}
            {editable && <td><button className="icon-button" disabled={periods.length <= 1} title="Remove period" onClick={() => removePeriod(index)}><Trash2 size={15} /></button></td>}
          </tr>)}</tbody>
        </table>
      </div>}
      {!subjects.length && <div className="empty-state">Add subjects before setting the timetable.</div>}
    </section>}
  </>
}
