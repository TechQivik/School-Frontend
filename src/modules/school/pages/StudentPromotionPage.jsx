import { useEffect, useMemo, useState } from 'react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, NoAccess, OkBox, useTenant } from '../../../components/common/ui'
import { useConfirm } from '../../../components/common/ConfirmProvider'
import { useAuth } from '../../../context/AuthContext'
import { api } from '../../../api/client'
import { capWords, classLabel } from '../../../utils/format'

async function fetchAll(path) {
  const first = await api(path)
  const items = [...first.data.items]
  const pages = first.data.pagination?.pages || 1
  for (let page = 2; page <= pages; page++) {
    items.push(...(await api(`${path}&page=${page}`)).data.items)
  }
  return items
}

const yearStart = year => new Date(year.startDate).getTime()
const studentLabel = student => `${capWords(student.name)}${student.admissionNo ? ` · ${student.admissionNo}` : ''}`

export default function StudentPromotionPage() {
  const confirm = useConfirm()
  const { user } = useAuth()
  const tenant = useTenant()
  const [years, setYears] = useState([])
  const [classes, setClasses] = useState([])
  const [sourceYearId, setSourceYearId] = useState('')
  const [sourceClassId, setSourceClassId] = useState('')
  const [destinationYearId, setDestinationYearId] = useState('')
  const [destinationClassId, setDestinationClassId] = useState('')
  const [students, setStudents] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')

  useEffect(() => {
    if (user?.role !== 'SCHOOL_ADMIN') return
    let active = true
    Promise.all([fetchAll('/school/academic-years?limit=100'), fetchAll('/school/classes?limit=100')])
      .then(([yearRows, classRows]) => {
        if (!active) return
        const orderedYears = yearRows.sort((a, b) => yearStart(a) - yearStart(b))
        setYears(orderedYears)
        setClasses(classRows)
        const currentYear = orderedYears.find(year => year.isCurrent) || orderedYears[orderedYears.length - 1]
        setSourceYearId(currentYear?._id || '')
      })
      .catch(error => active && setErr(error.message))
    return () => { active = false }
  }, [user?.role])

  const sourceYear = years.find(year => String(year._id) === String(sourceYearId))
  const laterYears = useMemo(() => sourceYear
    ? years.filter(year => yearStart(year) > yearStart(sourceYear))
    : [], [years, sourceYear])
  const sourceClasses = useMemo(() => classes.filter(item => String(item.academicYearId) === String(sourceYearId)), [classes, sourceYearId])
  const sourceClass = sourceClasses.find(item => String(item._id) === String(sourceClassId))
  const destinationClasses = useMemo(() => classes.filter(item =>
    String(item.academicYearId) === String(destinationYearId)
      && sourceClass
      && String(item.branchId) === String(sourceClass.branchId)
      && item.board === sourceClass.board), [classes, destinationYearId, sourceClass])
  const destinationYear = years.find(year => String(year._id) === String(destinationYearId))
  const selectedCount = selectedIds.length
  const allSelected = students.length > 0 && selectedCount === students.length

  useEffect(() => {
    if (!sourceClasses.some(item => String(item._id) === String(sourceClassId))) {
      setSourceClassId(sourceClasses[0]?._id || '')
    }
  }, [sourceClasses, sourceClassId])

  useEffect(() => {
    if (!laterYears.some(year => String(year._id) === String(destinationYearId))) {
      setDestinationYearId(laterYears[0]?._id || '')
    }
  }, [laterYears, destinationYearId])

  useEffect(() => {
    if (!destinationClasses.some(item => String(item._id) === String(destinationClassId))) {
      setDestinationClassId(destinationClasses[0]?._id || '')
    }
  }, [destinationClasses, destinationClassId])

  useEffect(() => {
    setStudents([])
    setSelectedIds([])
    setErr('')
    setLoading(false)
    if (user?.role !== 'SCHOOL_ADMIN' || !sourceClassId) return
    let active = true
    setLoading(true)
    fetchAll(`/school/students?classId=${encodeURIComponent(sourceClassId)}&status=ACTIVE&limit=100`)
      .then(items => active && setStudents(items))
      .catch(error => active && setErr(error.message))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [sourceClassId, user?.role])

  const toggleStudent = id => setSelectedIds(current => current.includes(id)
    ? current.filter(item => item !== id)
    : [...current, id])

  const refreshStudents = async () => {
    if (!sourceClassId) return
    setLoading(true)
    try {
      setStudents(await fetchAll(`/school/students?classId=${encodeURIComponent(sourceClassId)}&status=ACTIVE&limit=100`))
      setSelectedIds([])
    } catch (error) {
      setErr(error.message)
    } finally {
      setLoading(false)
    }
  }

  const promote = async () => {
    const destination = destinationClasses.find(item => String(item._id) === String(destinationClassId))
    if (!selectedCount || !destination) return
    const confirmed = await confirm(
      `Promote ${selectedCount} selected student(s) from ${classLabel(sourceClass)} to ${classLabel(destination)} for ${destinationYear?.name}? Only select students who passed and will continue at this school. Their roll numbers will be cleared for reassignment.`,
      { title: 'Promote students', confirmLabel: 'Promote students' },
    )
    if (!confirmed) return
    setBusy(true)
    setErr('')
    setOk('')
    try {
      const response = await api('/school/students/promote', {
        method: 'POST',
        body: { sourceClassId, destinationClassId, studentIds: selectedIds },
      })
      setOk(response.message)
      await refreshStudents()
    } catch (error) {
      setErr(error.message)
    } finally {
      setBusy(false)
    }
  }

  const markLeaving = async () => {
    if (!selectedCount) return
    const confirmed = await confirm(
      `Mark ${selectedCount} selected student(s) as TC issued? They will be excluded from active student lists and cannot be promoted in this action.`,
      { title: 'Mark students as leaving', confirmLabel: 'Mark as TC issued', destructive: true },
    )
    if (!confirmed) return
    setBusy(true)
    setErr('')
    setOk('')
    try {
      const response = await api('/school/students/mark-leaving', {
        method: 'POST',
        body: { sourceClassId, studentIds: selectedIds },
      })
      setOk(response.message)
      await refreshStudents()
    } catch (error) {
      setErr(error.message)
    } finally {
      setBusy(false)
    }
  }

  if (user?.role !== 'SCHOOL_ADMIN') return <><PageHeader title="Student promotion" description="" /><NoAccess what="student promotion" /></>
  if (tenant && !tenant.permissions?.STUDENTS?.includes('edit')) {
    return <><PageHeader title="Student promotion" description="" /><NoAccess what="student promotion" /></>
  }

  return <>
    <PageHeader title="Student promotion" description="Select students who passed and will continue at your school, then move them to a class in a later academic year." />
    <div className="welcome-strip" style={{ marginBottom: 16 }}>
      <div><strong>Promote continuing students in groups</strong><span>Select several students going to the same class. Students not selected stay unchanged; mark students leaving separately as TC issued.</span></div>
    </div>
    <OkBox msg={ok} /><ErrorBox msg={err} />
    <section className="panel listing-panel">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))', gap: 14, marginBottom: 18 }}>
        <label className="field-label"><span>Current academic year</span>
          <select className="plain-input" value={sourceYearId} onChange={event => { setSourceYearId(event.target.value); setSourceClassId('') }}>
            <option value="">Select academic year</option>
            {years.map(year => <option key={year._id} value={year._id}>{year.name}{year.isCurrent ? ' (current)' : ''}</option>)}
          </select>
        </label>
        <label className="field-label"><span>Current class</span>
          <select className="plain-input" value={sourceClassId} onChange={event => setSourceClassId(event.target.value)}>
            <option value="">Select class</option>
            {sourceClasses.map(item => <option key={item._id} value={item._id}>{classLabel(item)} · {item.board}</option>)}
          </select>
        </label>
        <label className="field-label"><span>Promote to academic year</span>
          <select className="plain-input" value={destinationYearId} onChange={event => setDestinationYearId(event.target.value)} disabled={!laterYears.length}>
            {!laterYears.length && <option value="">Create a later academic year first</option>}
            {laterYears.map(year => <option key={year._id} value={year._id}>{year.name}</option>)}
          </select>
        </label>
        <label className="field-label"><span>Destination class</span>
          <select className="plain-input" value={destinationClassId} onChange={event => setDestinationClassId(event.target.value)} disabled={!destinationClasses.length}>
            {!destinationClasses.length && <option value="">No matching classes in this year</option>}
            {destinationClasses.map(item => <option key={item._id} value={item._id}>{classLabel(item)}</option>)}
          </select>
        </label>
      </div>

      {!years.length && <div className="empty-state">Add academic years and classes before promoting students.</div>}
      {!!sourceClassId && !loading && !students.length && <div className="empty-state">No active students are assigned to this class.</div>}
      {loading && <div className="empty-state">Loading students…</div>}
      {!!students.length && <>
        <div className="list-toolbar" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span className="muted-line">{selectedCount} of {students.length} student(s) selected</span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="secondary-button" disabled={busy} onClick={() => setSelectedIds(allSelected ? [] : students.map(student => student._id))}>
              {allSelected ? 'Clear selection' : 'Select all'}
            </button>
            <button type="button" className="secondary-button" disabled={!selectedCount || busy || !destinationClassId} onClick={promote}>
              {busy ? 'Saving…' : `Promote selected${selectedCount ? ` (${selectedCount})` : ''}`}
            </button>
            <button type="button" className="secondary-button" style={{ color: '#b42318', borderColor: '#f0b5b0' }} disabled={!selectedCount || busy} onClick={markLeaving}>
              Mark selected as leaving
            </button>
          </div>
        </div>
        <div className="table-scroll"><table className="data-table">
          <thead><tr><th style={{ width: 52 }}>Select</th><th>Admission no</th><th>Student</th><th>Current class</th></tr></thead>
          <tbody>{students.map(student => <tr key={student._id}>
            <td><input type="checkbox" checked={selectedIds.includes(student._id)} onChange={() => toggleStudent(student._id)} aria-label={`Select ${student.name}`} /></td>
            <td>{student.admissionNo || '—'}</td>
            <td><strong>{studentLabel(student)}</strong></td>
            <td>{classLabel(sourceClass)}</td>
          </tr>)}</tbody>
        </table></div>
      </>}
    </section>
  </>
}
