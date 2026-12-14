import { useCallback, useEffect, useMemo, useState } from 'react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, NoAccess, OkBox, useTenant } from '../../../components/common/ui'
import { capWords, classLabel } from '../../../utils/format'
import { api } from '../../../api/client'

const STATUS = [['PRESENT', 'Present', '#16825a', '#e7f7ef'], ['ABSENT', 'Absent', '#c53030', '#fdecec'], ['LATE', 'Late', '#c2710c', '#fff3e0'], ['HALF_DAY', 'Half day', '#7c5cd6', '#f0ebff'], ['LEAVE', 'Leave', '#2563eb', '#e8f0ff']]
const today = () => new Date().toISOString().slice(0, 10)
const monthStart = () => today().slice(0, 8) + '01'

// One screen for both  Student attendance (type STUDENT: pick class)  and  Staff attendance (type STAFF: all teachers of a branch).
export default function AttendancePage({ type = 'STUDENT' }) {
  const isStudent = type === 'STUDENT', module = isStudent ? 'STUDENT_ATTENDANCE' : 'STAFF_ATTENDANCE'
  const tenant = useTenant(), canMark = !!tenant?.permissions?.[module]?.includes('create')
  const [tab, setTab] = useState('mark')
  const [classes, setClasses] = useState([]), [years, setYears] = useState([]), [branches, setBranches] = useState([])
  const [classId, setClassId] = useState(''), [branchId, setBranchId] = useState(''), [date, setDate] = useState(today())
  const [sheet, setSheet] = useState(null), [marks, setMarks] = useState({}), [loading, setLoading] = useState(false)
  const [from, setFrom] = useState(monthStart()), [to, setTo] = useState(today()), [summary, setSummary] = useState(null)
  const [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)

  useEffect(() => {
    if (isStudent) Promise.all([api('/school/classes?limit=100'), api('/school/academic-years?limit=100')]).then(([c, y]) => { setClasses(c.data.items); setYears(y.data.items); setClassId(id => id || c.data.items[0]?._id || '') }).catch(e => setErr(e.message))
    else api('/branches').then(r => { setBranches(r.data.items); setBranchId(id => id || r.data.items[0]?._id || '') }).catch(() => setBranchId('own'))   // teachers use their own branch
  }, [isStudent])

  const q = useMemo(() => isStudent ? (classId ? `classId=${classId}` : '') : (branchId && branchId !== 'own' ? `branchId=${branchId}` : branchId ? 'x=1' : ''), [isStudent, classId, branchId])
  const load = useCallback(() => {
    if (!q) { setSheet(null); return Promise.resolve() }
    setLoading(true)
    return api(`/school/attendance?type=${type}&date=${date}&${q}`).then(r => { setSheet(r.data); setMarks(Object.fromEntries(r.data.people.filter(p => p.status).map(p => [p.personId, p.status]))); setErr('') }).catch(e => { setSheet(null); setErr(e.message) }).finally(() => setLoading(false))
  }, [q, date, type])
  useEffect(() => { setOk(''); load() }, [load])

  const people = sheet?.people || []
  const counts = useMemo(() => Object.fromEntries(STATUS.map(([k]) => [k, people.filter(p => marks[p.personId] === k).length])), [people, marks])
  const unmarked = people.filter(p => !marks[p.personId]).length
  const setAll = s => setMarks(Object.fromEntries(people.map(p => [p.personId, s])))
  const save = async () => {
    if (unmarked) return setErr(`Mark everyone before saving (${unmarked} not marked). Tip: use “Mark all present” first, then change the exceptions.`)
    setBusy(true); setErr(''); setOk('')
    try {
      await api('/school/attendance/mark', { method: 'POST', body: { type, date, classId: sheet.classId || undefined, branchId: sheet.branchId, records: people.map(p => ({ personId: p.personId, status: marks[p.personId] })) } })
      setOk(`Attendance saved for ${date}.`); await load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const loadSummary = useCallback(() => {
    if (!q) return
    api(`/school/attendance/summary?type=${type}&from=${from}&to=${to}${isStudent ? `&classId=${classId}` : ''}`).then(r => setSummary(r.data.summary)).catch(e => setErr(e.message))
  }, [q, type, from, to, isStudent, classId])
  useEffect(() => { if (tab === 'summary') loadSummary() }, [tab, loadSummary])

  const className = id => { const c = classes.find(x => x._id === id); const y = years.find(x => x._id === c?.academicYearId); return c ? `${classLabel(c)}${y ? ` · ${y.name}` : ''}` : '' }
  const label = isStudent ? 'Student' : 'Staff'
  if (tenant?.permissions && !tenant.permissions[module]?.includes('view')) return <><PageHeader title={`${label} attendance`} description="" /><NoAccess what={`${label.toLowerCase()} attendance`} /></>
  return <>
    <PageHeader title={`${label} attendance`} description={isStudent ? 'Pick a date and class, mark each student, then save. Saving again for the same day updates it.' : 'Pick a date, mark each staff member, then save. Saving again for the same day updates it.'} />
    <div className="chip-row"><button className={tab === 'mark' ? 'on' : ''} onClick={() => setTab('mark')}>Mark attendance</button><button className={tab === 'summary' ? 'on' : ''} onClick={() => setTab('summary')}>Summary</button></div>
    <OkBox msg={ok} /><ErrorBox msg={err} />
    <section className="panel listing-panel">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 14, marginBottom: 16 }}>
        {tab === 'mark' ? <label className="field-label"><span>Date</span><input className="plain-input" type="date" max={today()} value={date} onChange={e => setDate(e.target.value || today())} /></label>
          : <><label className="field-label"><span>From</span><input className="plain-input" type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label className="field-label"><span>To</span><input className="plain-input" type="date" value={to} onChange={e => setTo(e.target.value)} /></label></>}
        {isStudent ? <label className="field-label"><span>Class</span><select className="plain-input" value={classId} onChange={e => setClassId(e.target.value)}>{!classes.length && <option value="">No classes yet</option>}{classes.map(c => <option key={c._id} value={c._id}>{className(c._id) || classLabel(c)}</option>)}</select></label>
          : branches.length > 1 && <label className="field-label"><span>Branch</span><select className="plain-input" value={branchId} onChange={e => setBranchId(e.target.value)}>{branches.map(b => <option key={b._id} value={b._id}>{capWords(b.name)}</option>)}</select></label>}
      </div>

      {tab === 'mark' && <>
        {sheet && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>{STATUS.map(([k, l, c, bg]) => <span key={k} style={{ background: bg, color: c, padding: '5px 10px', borderRadius: 999, fontWeight: 700 }}>{l}: {counts[k]}</span>)}<span style={{ background: '#eef2f9', color: '#475569', padding: '5px 10px', borderRadius: 999, fontWeight: 700 }}>Not marked: {unmarked}</span>{sheet.marked && <span style={{ color: '#16825a', fontWeight: 700, padding: '5px 4px' }}>✓ Saved earlier for this day</span>}</div>
          {canMark && <div style={{ display: 'flex', gap: 8 }}><button className="secondary-button" onClick={() => setAll('PRESENT')}>Mark all present</button><button className="secondary-button" onClick={() => setMarks({})}>Clear</button></div>}</div>}
        {loading && <div className="empty-state">Loading…</div>}
        {!loading && sheet && !people.length && <div className="empty-state">{isStudent ? 'There are no active students in this class yet.' : 'There are no staff members in this branch yet. Add them under Teachers.'}</div>}
        {!loading && !!people.length && <div className="table-scroll"><table className="data-table"><thead><tr><th>{isStudent ? 'Admission no' : 'Staff ID'}</th><th>Name</th><th>Status</th></tr></thead>
          <tbody>{people.map(p => <tr key={p.personId}><td>{p.idNo || '—'}</td><td><strong>{capWords(p.name)}</strong></td>
            <td><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{STATUS.map(([k, l, c, bg]) => { const on = marks[p.personId] === k; return <button key={k} type="button" disabled={!canMark} onClick={() => setMarks(m => ({ ...m, [p.personId]: k }))} aria-pressed={on}
              style={{ height: 30, padding: '0 11px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: canMark ? 'pointer' : 'default', border: `1px solid ${on ? c : '#dbe4f2'}`, background: on ? bg : '#fff', color: on ? c : '#64748b' }}>{l}</button> })}</div></td></tr>)}</tbody></table></div>}
        {!!people.length && (canMark ? <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}><button className="primary-button" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save attendance'}</button></div>
          : <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 12 }}>You can view attendance but you do not have permission to mark it.</p>)}
      </>}

      {tab === 'summary' && (summary === null ? <div className="empty-state">Loading…</div> : !people.length ? <div className="empty-state">No people to show.</div> :
        <div className="table-scroll"><table className="data-table"><thead><tr><th>Name</th><th>Present</th><th>Absent</th><th>Late</th><th>Half day</th><th>Leave</th><th>Days</th><th>Attendance %</th></tr></thead>
          <tbody>{people.map(p => { const s = summary[p.personId] || {}; return <tr key={p.personId}><td><strong>{capWords(p.name)}</strong><span className="muted-line">{p.idNo}</span></td><td>{s.PRESENT || 0}</td><td>{s.ABSENT || 0}</td><td>{s.LATE || 0}</td><td>{s.HALF_DAY || 0}</td><td>{s.LEAVE || 0}</td><td>{s.total || 0}</td>
            <td><strong className={s.total && s.percentage < 75 ? 'danger-text' : ''}>{s.total ? `${s.percentage}%` : '—'}</strong></td></tr> })}</tbody></table></div>)}
    </section>
  </>
}
