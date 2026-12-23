import { useEffect, useMemo, useState } from 'react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, NoAccess, OkBox, useTenant } from '../../../components/common/ui'
import { useConfirm } from '../../../components/common/ConfirmProvider'
import { useAuth } from '../../../context/AuthContext'
import { api } from '../../../api/client'
import { classLabel } from '../../../utils/format'
import { isSchoolAdminRole } from '../../../utils/roles'

async function fetchAll(path) {
  const first = await api(path)
  const items = [...first.data.items]
  const pages = first.data.pagination?.pages || 1
  for (let page = 2; page <= pages; page++) items.push(...(await api(`${path}&page=${page}`)).data.items)
  return items
}

const yearStart = year => new Date(year.startDate).getTime()
const examClassIds = exam => (exam.classIds?.length ? exam.classIds : exam.classId ? [exam.classId] : []).map(value => String(value?._id || value))
const studentLabel = student => `${student.name || 'Student'}${student.admissionNo ? ` · ${student.admissionNo}` : ''}`

export default function StudentPromotionPage() {
  const confirm = useConfirm()
  const { user } = useAuth()
  const isAdmin = isSchoolAdminRole(user)
  const tenant = useTenant()
  const [years, setYears] = useState([])
  const [classes, setClasses] = useState([])
  const [exams, setExams] = useState([])
  const [sourceYearId, setSourceYearId] = useState('')
  const [sourceClassId, setSourceClassId] = useState('')
  const [destinationYearId, setDestinationYearId] = useState('')
  const [destinationClassId, setDestinationClassId] = useState('')
  const [examId, setExamId] = useState('')
  const [allowMissingMarks, setAllowMissingMarks] = useState(false)
  const [minimumPercentage, setMinimumPercentage] = useState('0')
  const [eligibility, setEligibility] = useState(null)
  const [selectedIds, setSelectedIds] = useState([])
  const [overrideReason, setOverrideReason] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')

  useEffect(() => {
    if (!isAdmin) return
    let active = true
    Promise.all([
      fetchAll('/school/academic-years?limit=100'),
      fetchAll('/school/classes?limit=100'),
      fetchAll('/school/exams?limit=100'),
    ]).then(([yearRows, classRows, examRows]) => {
      if (!active) return
      const orderedYears = yearRows.sort((a, b) => yearStart(a) - yearStart(b))
      setYears(orderedYears)
      setClasses(classRows)
      setExams(examRows.filter(exam => exam.published))
      const currentYear = orderedYears.find(year => year.isCurrent) || orderedYears[orderedYears.length - 1]
      setSourceYearId(currentYear?._id || '')
    }).catch(error => active && setErr(error.message))
    return () => { active = false }
  }, [isAdmin])

  const sourceYear = years.find(year => String(year._id) === String(sourceYearId))
  const laterYears = useMemo(() => sourceYear
    ? years.filter(year => yearStart(year) > yearStart(sourceYear))
    : [], [years, sourceYear])
  const sourceClasses = useMemo(() => classes.filter(item => String(item.academicYearId?._id || item.academicYearId) === String(sourceYearId)), [classes, sourceYearId])
  const sourceClass = sourceClasses.find(item => String(item._id) === String(sourceClassId))
  const destinationClasses = useMemo(() => classes.filter(item =>
    String(item.academicYearId?._id || item.academicYearId) === String(destinationYearId)
      && sourceClass
      && String(item.branchId?._id || item.branchId) === String(sourceClass.branchId?._id || sourceClass.branchId)
      && item.board === sourceClass.board), [classes, destinationYearId, sourceClass])
  const destinationYear = years.find(year => String(year._id) === String(destinationYearId))
  const availableExams = useMemo(() => exams.filter(exam => examClassIds(exam).includes(String(sourceClassId))), [exams, sourceClassId])
  const selectedExam = exams.find(exam => String(exam._id) === String(examId))
  const eligibleStudents = eligibility?.students.filter(student => student.eligible) || []
  const ineligibleStudents = eligibility?.students.filter(student => !student.eligible) || []
  const selectedOverrides = ineligibleStudents.filter(student => selectedIds.includes(String(student.studentId)))
  const selectedCount = selectedIds.length

  useEffect(() => {
    if (!sourceClasses.some(item => String(item._id) === String(sourceClassId))) setSourceClassId(sourceClasses[0]?._id || '')
  }, [sourceClasses, sourceClassId])
  useEffect(() => {
    if (!laterYears.some(year => String(year._id) === String(destinationYearId))) setDestinationYearId(laterYears[0]?._id || '')
  }, [laterYears, destinationYearId])
  useEffect(() => {
    if (!destinationClasses.some(item => String(item._id) === String(destinationClassId))) setDestinationClassId(destinationClasses[0]?._id || '')
  }, [destinationClasses, destinationClassId])
  useEffect(() => {
    if (!availableExams.some(exam => String(exam._id) === String(examId))) setExamId(availableExams[0]?._id || '')
  }, [availableExams, examId])

  useEffect(() => {
    setEligibility(null)
    setSelectedIds([])
    setOverrideReason('')
    setErr('')
    if (!sourceClassId || !examId || minimumPercentage === '') return
    let active = true
    setLoading(true)
    const query = new URLSearchParams({
      sourceClassId,
      examId,
      minimumPercentage,
      allowMissingMarks: String(allowMissingMarks),
    })
    api(`/school/students/promotion-eligibility?${query}`)
      .then(response => {
        if (!active) return
        setEligibility(response.data)
        setSelectedIds(response.data.students.filter(student => student.eligible).map(student => String(student.studentId)))
      })
      .catch(error => active && setErr(error.message))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [sourceClassId, examId, minimumPercentage, allowMissingMarks, refreshKey])

  const toggleStudent = id => setSelectedIds(current => current.includes(String(id))
    ? current.filter(item => item !== String(id))
    : [...current, String(id)])

  const refreshEligibility = () => setRefreshKey(value => value + 1)

  const promote = async () => {
    const destination = destinationClasses.find(item => String(item._id) === String(destinationClassId))
    if (!selectedCount || !destination || !eligibility) return
    if (selectedOverrides.length && !overrideReason.trim()) {
      setErr('Enter a reason for overriding promotion eligibility.')
      return
    }
    const confirmed = await confirm(
      `Promote ${selectedCount} selected student(s) based on ${selectedExam?.name}. ${selectedOverrides.length ? `${selectedOverrides.length} student(s) are overridden. ` : ''}Destination: ${classLabel(destination)} · ${destinationYear?.name}.`,
      { title: 'Promote students', confirmLabel: 'Promote students' },
    )
    if (!confirmed) return
    setBusy(true)
    setErr('')
    setOk('')
    try {
      const response = await api('/school/students/promote', {
        method: 'POST',
        body: {
          sourceClassId,
          destinationClassId,
          examId,
          allowMissingMarks,
          minimumPercentage: Number(minimumPercentage),
          studentIds: selectedIds,
          overriddenStudentIds: selectedOverrides.map(student => String(student.studentId)),
          overrideReason: overrideReason.trim(),
        },
      })
      setOk(response.message)
      refreshEligibility()
    } catch (error) {
      setErr(error.message)
    } finally {
      setBusy(false)
    }
  }

  const markLeaving = async () => {
    if (!selectedCount) return
    const confirmed = await confirm(
      `Mark ${selectedCount} selected student(s) as TC issued? They will be excluded from active student lists.`,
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
      refreshEligibility()
    } catch (error) {
      setErr(error.message)
    } finally {
      setBusy(false)
    }
  }

  if (!isAdmin) return <><PageHeader title="Student promotion" description="" /><NoAccess what="student promotion" /></>
  if (tenant && (!tenant.permissions?.STUDENTS?.includes('edit') || !tenant.permissions?.EXAMS?.includes('view'))) {
    return <><PageHeader title="Student promotion" description="" /><NoAccess what="student promotion and exam results" /></>
  }

  const StudentRows = ({ students, allowOverride = false }) => <div className="table-scroll"><table className="data-table">
    <thead><tr><th style={{ width: 52 }}>Select</th><th>Admission no</th><th>Student</th><th>Percentage</th>{allowOverride && <th>Eligibility reason</th>}</tr></thead>
    <tbody>{students.map(student => {
      const id = String(student.studentId)
      return <tr key={id}>
        <td><input type="checkbox" checked={selectedIds.includes(id)} disabled={busy} onChange={() => toggleStudent(id)} aria-label={`Select ${student.name}`} /></td>
        <td>{student.admissionNo || '—'}</td>
        <td><strong>{studentLabel(student)}</strong></td>
        <td>{Number(student.percentage).toFixed(2)}%</td>
        {allowOverride && <td>{student.reasons.join('; ')}</td>}
      </tr>
    })}</tbody>
  </table></div>

  return <>
    <PageHeader title="Student promotion" description="Select a published exam and configurable eligibility rules. Eligible students are separated from ineligible students; overrides require a reason." />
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
        <label className="field-label"><span>Published exam results</span>
          <select className="plain-input" value={examId} onChange={event => setExamId(event.target.value)} disabled={!availableExams.length}>
            {!availableExams.length && <option value="">No published exam for this class</option>}
            {availableExams.map(exam => <option key={exam._id} value={exam._id}>{exam.name}{exam.term ? ` · ${exam.term}` : ''}</option>)}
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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 14, alignItems: 'end', marginBottom: 18 }}>
        <label className="field-label"><span>Minimum overall percentage</span>
          <input className="plain-input" type="number" min="0" max="100" step="0.01" value={minimumPercentage} onChange={event => setMinimumPercentage(event.target.value)} />
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 9, minHeight: 42, fontSize: 13 }}>
          <input type="checkbox" checked={allowMissingMarks} onChange={event => setAllowMissingMarks(event.target.checked)} />
          Missing subject marks do not block promotion
        </label>
      </div>
      <p className="muted-line" style={{ marginTop: -8, marginBottom: 16 }}>When allowed, missing marks count as zero toward the overall percentage. Entered marks must still meet each subject’s minimum.</p>
      {eligibility?.subjects?.length > 0 && <div className="welcome-strip" style={{ marginBottom: 16 }}>
        <div><strong>Subject minimum marks from {selectedExam?.name}</strong><span>{eligibility.subjects.map(slot => `${slot.subject}: ${slot.passMarks} / ${slot.maxMarks}`).join(' · ')}</span></div>
      </div>}
      {!years.length && <div className="empty-state">Add academic years, classes, and published exam results before promoting students.</div>}
      {!exams.length && !!sourceClassId && <div className="empty-state">Publish an exam for this class before starting promotion.</div>}
      {loading && <div className="empty-state">Checking exam marks and promotion eligibility…</div>}
      {!loading && !!eligibility && <>
        <div className="welcome-strip" style={{ marginBottom: 16 }}>
          <div><strong>{eligibleStudents.length} eligible · {ineligibleStudents.length} ineligible</strong><span>Subject minimums and the configured overall percentage are checked for every active student in this class.</span></div>
        </div>
        {!!eligibleStudents.length && <section style={{ marginBottom: 18 }}>
          <h3>Eligible students</h3>
          <StudentRows students={eligibleStudents} />
        </section>}
        {!!ineligibleStudents.length && <section style={{ marginBottom: 18 }}>
          <h3>Ineligible students — select to override</h3>
          <StudentRows students={ineligibleStudents} allowOverride />
          {!!selectedOverrides.length && <label className="field-label" style={{ marginTop: 12 }}>
            <span>Reason for overriding {selectedOverrides.length} student(s)</span>
            <textarea className="plain-input" rows={3} maxLength={500} value={overrideReason} onChange={event => setOverrideReason(event.target.value)} placeholder="Explain why these students should be promoted despite the selected rules." />
          </label>}
        </section>}
        <div className="list-toolbar" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <span className="muted-line">{selectedCount} student(s) selected · {selectedOverrides.length} override(s)</span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="primary-button" disabled={!selectedCount || busy || !destinationClassId || (selectedOverrides.length > 0 && !overrideReason.trim())} onClick={promote}>
              {busy ? 'Saving…' : `Promote selected${selectedCount ? ` (${selectedCount})` : ''}`}
            </button>
            <button type="button" className="secondary-button" style={{ color: '#b42318', borderColor: '#f0b5b0' }} disabled={!selectedCount || busy} onClick={markLeaving}>Mark selected as leaving</button>
          </div>
        </div>
      </>}
    </section>
  </>
}
