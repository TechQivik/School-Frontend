import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { capWords, classLabel } from '../../utils/format'
import { useAuth } from '../../context/AuthContext'
import { isSchoolAdminRole } from '../../utils/roles'

// Leave form: Student / Staff  ->  (staff list)  or  (academic year -> class -> student).
// Writes applicantType, academicYearId, classId and applicantId into the form values.
export default function LeaveApplicantPicker({ values, setValues, lookups }) {
  const { user } = useAuth()
  const isAdmin = isSchoolAdminRole(user)
  const set = patch => setValues(s => ({ ...s, ...patch }))
  const years = lookups['academic-years'], classes = lookups.classes, teachers = lookups.teachers
  const type = values.applicantType, yearId = values.academicYearId, classId = values.classId
  const [students, setStudents] = useState(null)
  const [children, setChildren] = useState(null)
  const [ownTeacherProfile, setOwnTeacherProfile] = useState(undefined)
  const locked = !!values._id   // when editing a request the applicant is fixed

  useEffect(() => {
    if (user.role !== 'PARENT') return
    let live = true
    api('/school/my-children').then(r => live && setChildren(r.data.items)).catch(() => live && setChildren([]))
    return () => { live = false }
  }, [user.role])

  useEffect(() => {
    if (locked || user.role !== 'TEACHER') return
    let live = true
    api('/school/my-teacher-profile').then(r => {
      if (!live) return
      const profile = r.data.profile
      setOwnTeacherProfile(profile)
      set({ applicantType: 'STAFF', applicantId: profile._id, applicantName: profile.name })
    }).catch(() => live && setOwnTeacherProfile(null))
    return () => { live = false }
  }, [locked, user.role])

  useEffect(() => {   // pre-select the current academic year
    if (locked || !isAdmin || type !== 'STUDENT' || yearId || !years?.length) return
    const cur = years.find(y => y.isCurrent); if (cur) set({ academicYearId: cur._id })
  }, [locked, isAdmin, type, yearId, years])  // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (locked || type !== 'STAFF' || yearId || !years?.length) return
    const currentYear = years.find(year => year.isCurrent)
    if (currentYear) set({ academicYearId: currentYear._id })
  }, [locked, type, yearId, years]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (locked || type !== 'STUDENT' || !classId) { setStudents(null); return }
    let live = true; setStudents(null)
    api(`/school/students?classId=${classId}&status=ACTIVE&limit=100`).then(r => live && setStudents(r.data.items)).catch(() => live && setStudents([]))
    return () => { live = false }
  }, [type, classId, locked])

  const Select = ({ label, value, onChange, children, disabled }) => <label className="field-label"><span>{label}<span style={{ color: '#c65353' }}> *</span></span>
    <select className="plain-input" value={value || ''} disabled={disabled} onChange={e => onChange(e.target.value)}><option value="">Select</option>{children}</select></label>

  if (locked) {
    const y = years?.find(x => x._id === yearId), c = classes?.find(x => x._id === classId)
    return <div className="field-label"><span>Applicant</span>
      <div className="plain-input" style={{ display: 'flex', alignItems: 'center', background: '#f4f7fc' }}>
        {type === 'STAFF' ? 'Staff' : 'Student'} · {capWords(values.applicantName) || '—'}{y ? ` · ${y.name}` : ''}{c ? ` · ${classLabel(c)}` : ''}</div></div>
  }

  if (user.role === 'PARENT') {
    return children === null ? <div className="field-label"><span>Student</span><div className="plain-input">Loading your children…</div></div>
      : <Select label="Student" value={values.applicantId} onChange={id => {
        const student = children.find(item => item._id === id)
        set({ applicantType: 'STUDENT', applicantId: id, classId: student?.classId || '', applicantName: student?.name || '' })
      }}>
        {children.map(student => <option key={student._id} value={student._id}>{capWords(student.name)}{student.className ? ` · ${student.className}` : ''}</option>)}
      </Select>
  }

  if (user.role === 'TEACHER') {
    return <div className="field-label"><span>Teacher leave</span><div className="plain-input" style={{ background: '#f4f7fc' }}>{ownTeacherProfile ? capWords(ownTeacherProfile.name) : ownTeacherProfile === null ? 'Teacher profile not linked to this login.' : 'Loading teacher profile…'}</div></div>
  }

  const classOptions = (classes || []).filter(c => !yearId || c.academicYearId === yearId)
  const hint = t => <span style={{ fontSize: 11, color: '#c65353', fontWeight: 500 }}>{t}</span>

  return <>
    <Select label="Leave for" value={type} onChange={v => set({ applicantType: v, applicantId: '', classId: '', academicYearId: '' })}>
      <option value="STUDENT">Student</option><option value="STAFF">Staff</option></Select>

    {type === 'STAFF' && (teachers === undefined ? <select className="plain-input" disabled><option>Loading…</option></select>
      : !teachers.length ? hint('No teaching staff yet. Add them in "Staff" first.')
        : <Select label="Staff" value={values.applicantId} onChange={v => set({ applicantId: v })}>{teachers.map(t => <option key={t._id} value={t._id}>{capWords(t.name)}{t.staffId ? ` (${t.staffId})` : ''}</option>)}</Select>)}

    {type === 'STUDENT' && <>
      {years !== undefined && !years.length ? hint('No academic years yet. Add one in "Academic years" first.') :
        <Select label="Academic year" value={yearId} onChange={v => set({ academicYearId: v, classId: '', applicantId: '' })}>{(years || []).map(y => <option key={y._id} value={y._id}>{y.name}{y.isCurrent ? ' (current)' : ''}</option>)}</Select>}
      {yearId && (classOptions.length
        ? <Select label="Class" value={classId} onChange={v => set({ classId: v, applicantId: '' })}>{classOptions.map(c => <option key={c._id} value={c._id}>{classLabel(c)}</option>)}</Select>
        : hint('No classes in this academic year.'))}
      {classId && (students === null ? <select className="plain-input" disabled><option>Loading students…</option></select>
        : !students.length ? hint('No students in this class.')
          : <Select label="Student" value={values.applicantId} onChange={v => set({ applicantId: v })}>{students.map(s => <option key={s._id} value={s._id}>{capWords(s.name)}{s.admissionNo ? ` (${s.admissionNo})` : ''}</option>)}</Select>)}
    </>}
  </>
}
