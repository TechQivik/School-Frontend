import { useCallback, useEffect, useMemo, useState } from 'react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, NoAccess, OkBox, useTenant } from '../../../components/common/ui'
import { capWords, classLabel } from '../../../utils/format'
import { api, downloadFile } from '../../../api/client'
import { Download, FileSpreadsheet, History, Lock, Upload } from 'lucide-react'
import BulkImportPanel from '../BulkImportPanel'

const today = () => new Date().toISOString().slice(0, 10)
const staffLockDate = () => { const date = new Date(); date.setDate(date.getDate() - 30); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` }
const monthStart = () => today().slice(0, 8) + '01'
const TONE = { PRESENT: ['#16825a', '#e7f7ef'], ABSENT: ['#c53030', '#fdecec'] }
const SESSIONS = [['fn', 'Forenoon'], ['an', 'Afternoon']]
const STAFF_CATEGORIES = [['', 'All staff'], ['TEACHER', 'Teaching staff'], ['OFFICE_STAFF', 'Office staff']]
const when = v => v ? new Date(v).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'

// Every person has two sessions a day. Click Present or Absent for the whole day, then untick Forenoon or Afternoon
// for the session that is different (e.g. Present, untick Afternoon = present in the forenoon only).
//   marks[id] = { mode: 'PRESENT' | 'ABSENT', fn: 'PRESENT' | 'ABSENT', an: 'PRESENT' | 'ABSENT' }
const whole = m => ({ mode: m, fn: m, an: m })
const kind = x => (x.fn === 'PRESENT' && x.an === 'PRESENT' ? 'PRESENT' : x.fn === 'ABSENT' && x.an === 'ABSENT' ? 'ABSENT' : 'PARTIAL')
const describe = x => kind(x) === 'PRESENT' ? 'Present all day' : kind(x) === 'ABSENT' ? 'Absent all day' : `${x.fn === 'PRESENT' ? 'Forenoon present, afternoon absent' : 'Forenoon absent, afternoon present'}`
const ATTENDANCE_BULK_FIELDS = [
  ['date', 'Date (YYYY-MM-DD)', 'date', null, '*'],
  ['classId', 'Class', 'ref', 'classes'],
  ['person', 'Student name / admission no / ID or staff name / staff ID', 'text', null, '*'],
  ['forenoon', 'Forenoon (PRESENT or ABSENT)', 'select', ['PRESENT', 'ABSENT'], '*'],
  ['afternoon', 'Afternoon (PRESENT or ABSENT)', 'select', ['PRESENT', 'ABSENT'], '*'],
]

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

export default function AttendancePage({ type = 'STUDENT' }) {
  const isStudent = type === 'STUDENT', module = isStudent ? 'STUDENT_ATTENDANCE' : 'STAFF_ATTENDANCE'
  const label = isStudent ? 'Student' : 'Staff'
  const tenant = useTenant(), canCreate = !!tenant?.permissions?.[module]?.includes('create')
  const [tab, setTab] = useState('mark')
  const [classes, setClasses] = useState([]), [years, setYears] = useState([]), [branches, setBranches] = useState([])
  const [classId, setClassId] = useState(''), [branchId, setBranchId] = useState(''), [date, setDate] = useState(today())
  const [sheet, setSheet] = useState(null), [marks, setMarks] = useState({}), [loading, setLoading] = useState(false)
  const [from, setFrom] = useState(monthStart()), [to, setTo] = useState(today()), [summary, setSummary] = useState(null), [summaryPeople, setSummaryPeople] = useState([]), [takers, setTakers] = useState([])
  const [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false), [bulkPeople, setBulkPeople] = useState([])
  const [bulkClasses, setBulkClasses] = useState([])
  const [bulkReady, setBulkReady] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [staffCategory, setStaffCategory] = useState(''), [historyOpen, setHistoryOpen] = useState(false)

  useEffect(() => {
    if (isStudent) Promise.all([api('/school/classes?limit=100'), api('/school/academic-years?limit=100')]).then(([c, y]) => { setClasses(c.data.items); setYears(y.data.items); setClassId(id => { const saved = (() => { try { return localStorage.getItem('attendanceClass') } catch { return null } })(); return id || (c.data.items.some(x => x._id === saved) ? saved : c.data.items[0]?._id) || '' }) }).catch(e => setErr(e.message))
    else api('/branches').then(r => { setBranches(r.data.items); setBranchId(id => id || r.data.items[0]?._id || '') }).catch(() => setBranchId('own'))   // teachers use their own branch
  }, [isStudent])

  useEffect(() => {
    if (!bulkOpen) return
    let active = true
    setBulkReady(false)
    const peoplePath = isStudent ? '/school/students?limit=100&status=ACTIVE' : '/school/teachers?limit=100'
    const classRequest = isStudent ? fetchAll('/school/classes?limit=100') : Promise.resolve([])
    Promise.all([fetchAll(peoplePath), classRequest]).then(([people, classRows]) => {
      if (active) { setBulkPeople(people); setBulkClasses(classRows); setBulkReady(true) }
    }).catch(error => active && setErr(error.message))
    return () => { active = false }
  }, [bulkOpen, isStudent])

  const q = useMemo(() => isStudent ? (classId ? `classId=${classId}` : '') : (branchId && branchId !== 'own' ? `branchId=${branchId}` : branchId ? 'x=1' : '') + (branchId && staffCategory ? `&staffCategory=${staffCategory}` : ''), [isStudent, classId, branchId, staffCategory])
  const load = useCallback(() => {
    if (!q) { setSheet(null); return Promise.resolve() }
    setLoading(true)
    return api(`/school/attendance?type=${type}&date=${date}&${q}`).then(r => {
      setSheet(r.data)
      setMarks(Object.fromEntries(r.data.people.filter(p => p.forenoon && p.afternoon).map(p => [p.personId, { mode: p.status === 'ABSENT' ? 'ABSENT' : 'PRESENT', fn: p.forenoon, an: p.afternoon }])))
      setErr('')
    }).catch(e => { setSheet(null); setErr(e.message) }).finally(() => setLoading(false))
  }, [q, date, type])
  useEffect(() => { setOk(''); load() }, [load])

  const people = sheet?.people || []
  const staffDateLocked = !isStudent && date < staffLockDate()
  const dateLocked = !!sheet?.locked || staffDateLocked
  const canMark = canCreate && !dateLocked
  const counts = useMemo(() => {
    const c = { PRESENT: 0, ABSENT: 0, PARTIAL: 0, none: 0 }
    people.forEach(p => { const m = marks[p.personId]; if (m) c[kind(m)]++; else c.none++ })
    return c
  }, [people, marks])
  const choose = (id, mode) => setMarks(m => ({ ...m, [id]: whole(mode) }))
  const toggleSession = (id, sess) => setMarks(m => ({ ...m, [id]: { ...m[id], [sess]: m[id][sess] === 'PRESENT' ? 'ABSENT' : 'PRESENT' } }))
  const markAll = mode => setMarks(Object.fromEntries(people.map(p => [p.personId, whole(mode)])))
  const save = async () => {
    if (counts.none) return setErr(`Mark everyone before saving (${counts.none} not marked). Tip: use “Mark all present” first, then change the exceptions.`)
    setBusy(true); setErr(''); setOk('')
    try {
      await api('/school/attendance/mark', { method: 'POST', body: { type, date, classId: sheet.classId || undefined, branchId: sheet.branchId, records: people.map(p => ({ personId: p.personId, forenoon: marks[p.personId].fn, afternoon: marks[p.personId].an })) } })
      setOk(`Attendance saved for ${date}.`); await load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const bulkConfig = {
    key: `${type.toLowerCase()}-attendance`,
    title: `${label} attendance`,
    confirmImport: 'Attendance upload replaces the saved attendance sheet for each date and class included. Continue?',
    confirmTitle: 'Replace attendance sheets',
    confirmLabel: 'Import attendance',
    validate: row => !/^\d{4}-\d{2}-\d{2}$/.test(row.date) || Number.isNaN(Date.parse(`${row.date}T00:00:00Z`)) || new Date(`${row.date}T00:00:00Z`).toISOString().slice(0, 10) !== row.date ? 'Date must be a valid date in YYYY-MM-DD format.'
      : !isStudent && row.date < staffLockDate() ? 'Staff attendance older than 30 days cannot be edited.'
      : isStudent && !row.classId ? 'Choose a class for student attendance.'
        : '',
    importRows: async (records, selectedBranchId, activeLookups) => {
      const failures = [], groups = new Map()
      records.forEach(record => {
        const row = record.payload
        const rawPerson = String(row.person || '').trim().toLowerCase()
        const candidates = bulkPeople.filter(person => String(person._id) === String(row.person)
          || String(person.name || '').trim().toLowerCase() === rawPerson
          || String((isStudent ? person.admissionNo : person.staffId) || '').trim().toLowerCase() === rawPerson)
        if (candidates.length !== 1) {
          failures.push(`Row ${record.line}: ${candidates.length ? 'Person matches multiple records; use an ID.' : 'Person not found; check the name, admission no, staff ID, or ID.'}`)
          return
        }
        const person = candidates[0]
        const classRow = isStudent ? (activeLookups.classes || bulkClasses).find(item => String(item._id) === String(row.classId)) : null
        if (isStudent && !classRow) {
          failures.push(`Row ${record.line}: Class not found.`)
          return
        }
        const classKey = classRow?._id || ''
        const groupKey = [type, row.date, classKey, isStudent ? classRow.branchId : selectedBranchId].join('|')
        const group = groups.get(groupKey) || { type, date: row.date, classId: classKey, branchId: isStudent ? classRow.branchId : selectedBranchId, rows: [], seen: new Set() }
        if (group.seen.has(String(person._id))) {
          failures.push(`Row ${record.line}: Person is repeated for the same date and class.`)
          return
        }
        group.seen.add(String(person._id))
        group.rows.push({ line: record.line, value: { personId: person._id, forenoon: row.forenoon, afternoon: row.afternoon } })
        groups.set(groupKey, group)
      })
      if (failures.length) return { success: 0, failures }
      let success = 0
      for (const group of groups.values()) {
        try {
          await api('/school/attendance/mark', { method: 'POST', body: { type: group.type, date: group.date, classId: group.classId || undefined, branchId: group.branchId, records: group.rows.map(item => item.value) } })
          success += group.rows.length
        } catch (error) {
          failures.push(...group.rows.map(item => `Row ${item.line}: ${error.message}`))
        }
      }
      return { success, failures }
    },
  }
  const summaryQuery = `type=${type}&from=${from}&to=${to}${isStudent ? `&classId=${classId}` : ''}${!isStudent && branchId && branchId !== 'own' ? `&branchId=${branchId}` : ''}${!isStudent && staffCategory ? `&staffCategory=${staffCategory}` : ''}`
  const downloadExcel = async () => {
    setExporting(true); setErr('')
    try { await downloadFile(`/school/attendance/summary.xlsx?${summaryQuery}`, `${type.toLowerCase()}-attendance-${from}-to-${to}.xlsx`) }
    catch (error) { setErr(error.message) } finally { setExporting(false) }
  }
  const loadSummary = useCallback(() => {
    if (!q) return
    setSummary(null)
    setSummaryPeople([])
    api(`/school/attendance/summary?${summaryQuery}`).then(r => { setSummary(r.data.summary); setSummaryPeople(r.data.people || []); setTakers(r.data.takenBy || []) }).catch(e => setErr(e.message))
  }, [q, summaryQuery])
  useEffect(() => { if (tab === 'summary') loadSummary() }, [tab, loadSummary])
  const downloadAttendancePdf = async () => {
    setExporting(true); setErr('')
    try { await downloadFile(`/school/attendance/summary.pdf?classId=${encodeURIComponent(classId)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, 'student-attendance-summary.pdf') }
    catch (error) { setErr(error.message) }
    finally { setExporting(false) }
  }

  const className = c => { const y = years.find(x => x._id === c.academicYearId); return `${classLabel(c)}${y ? ` · ${y.name}` : ''}` }
  if (tenant && (!tenant.permissions?.[module]?.includes('view') || (isStudent && !tenant.permissions?.STUDENTS?.includes('view')))) return <><PageHeader title={`${label} attendance`} description="" /><NoAccess what={`${label.toLowerCase()} attendance`} /></>
  const pill = (txt, c, bg) => <span style={{ background: bg, color: c, padding: '5px 10px', borderRadius: 999, fontWeight: 700 }}>{txt}</span>
  return <>
    <PageHeader exportable={false} title={`${label} attendance`} description={`Mark ${isStudent ? 'each student' : 'each staff member'} Present or Absent, then choose Forenoon / Afternoon if the day was split. Saving again for the same day updates it.`}
      action={canCreate && <button className="secondary-button" onClick={() => setBulkOpen(open => !open)}><Upload size={15} /> Bulk upload</button>} />
    <div className="chip-row"><button className={tab === 'mark' ? 'on' : ''} onClick={() => setTab('mark')}>Mark attendance</button><button className={tab === 'summary' ? 'on' : ''} onClick={() => setTab('summary')}>Summary</button></div>
    <OkBox msg={ok} /><ErrorBox msg={err} />
    {bulkOpen && <BulkImportPanel cfg={bulkConfig} fields={ATTENDANCE_BULK_FIELDS.filter(field => field[0] !== 'classId' || isStudent).map(field => field[0] === 'classId' && isStudent ? [...field.slice(0, 4), '*'] : field)}
      lookups={{ classes: bulkClasses }} branches={branches} ready={bulkReady} onComplete={() => { setOk('Attendance CSV imported.'); load() }} onClose={() => setBulkOpen(false)} />}
    <section className="panel listing-panel">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 14, marginBottom: 16 }}>
        {tab === 'mark' ? <label className="field-label"><span>Date</span><input className="plain-input" type="date" max={today()} value={date} onChange={e => setDate(e.target.value || today())} /></label>
          : <><label className="field-label"><span>From</span><input className="plain-input" type="date" value={from} onChange={e => setFrom(e.target.value)} /></label><label className="field-label"><span>To</span><input className="plain-input" type="date" value={to} onChange={e => setTo(e.target.value)} /></label></>}
        {isStudent ? <label className="field-label"><span>Class</span><select className="plain-input" value={classId} onChange={e => { setClassId(e.target.value); try { localStorage.setItem('attendanceClass', e.target.value) } catch { /* private mode */ } }}>{!classes.length && <option value="">No classes yet</option>}{classes.map(c => <option key={c._id} value={c._id}>{className(c)}</option>)}</select></label>
          : <>{branches.length > 1 && <label className="field-label"><span>Branch</span><select className="plain-input" value={branchId} onChange={e => setBranchId(e.target.value)}>{branches.map(b => <option key={b._id} value={b._id}>{capWords(b.name)}</option>)}</select></label>}
            <label className="field-label"><span>Staff category</span><select className="plain-input" value={staffCategory} onChange={e => setStaffCategory(e.target.value)}>{STAFF_CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label></>}
      </div>

      {tab === 'mark' && <>
        {sheet?.locked && <div className="att-lock-note"><Lock size={15} /> Staff attendance older than {sheet.lockDays || 30} days is locked. You can view it but not change it.</div>}
          {dateLocked && <div className="att-lock-note"><Lock size={15} /> Staff attendance older than {sheet?.lockDays || 30} days is locked. You can view it but not change it.</div>}
        {sheet && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12 }}>
            {pill(`Present: ${counts.PRESENT}`, ...TONE.PRESENT)}{pill(`Absent: ${counts.ABSENT}`, ...TONE.ABSENT)}{pill(`One session: ${counts.PARTIAL}`, '#c2710c', '#fff3e0')}{pill(`Not marked: ${counts.none}`, '#475569', '#eef2f9')}
            {sheet.marked && <span style={{ color: '#16825a', fontWeight: 700, padding: '5px 4px' }}>✓ Saved earlier for this day</span>}</div>
          {canMark && <div style={{ display: 'flex', gap: 8 }}><button className="secondary-button" onClick={() => markAll('PRESENT')}>Mark all present</button><button className="secondary-button" onClick={() => setMarks({})}>Clear</button></div>}</div>}
        {loading && <div className="empty-state">Loading…</div>}
        {!loading && sheet && !people.length && <div className="empty-state">{isStudent ? 'There are no active students in this class yet.' : 'There are no staff members in this branch yet. Add them under Staff.'}</div>}
        {!loading && !!people.length && <div className="table-scroll"><table className="data-table"><thead><tr><th>{isStudent ? 'Admission no' : 'Staff ID'}</th><th>Name</th>{!isStudent && <th>Category</th>}<th>Attendance</th></tr></thead>
          <tbody>{people.map(p => { const m = marks[p.personId]; return <tr key={p.personId}><td>{p.idNo || '—'}</td><td><strong>{capWords(p.name)}</strong></td>{!isStudent && <td>{p.staffCategory === 'OFFICE_STAFF' ? 'Office staff' : 'Teaching staff'}</td>}
            <td><div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 6 }}>{['PRESENT', 'ABSENT'].map(k => { const on = m?.mode === k, [c, bg] = TONE[k]; return <button key={k} type="button" disabled={!canMark} aria-pressed={on} onClick={() => choose(p.personId, k)}
                style={{ height: 30, padding: '0 14px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: canMark ? 'pointer' : 'default', border: `1px solid ${on ? c : '#dbe4f2'}`, background: on ? bg : '#fff', color: on ? c : '#64748b' }}>{k === 'PRESENT' ? 'Present' : 'Absent'}</button> })}</div>
              {m && <div style={{ display: 'flex', gap: 6 }}>{SESSIONS.map(([sess, text]) => { const on = m[sess] === m.mode, [c, bg] = TONE[m.mode]; return <button key={sess} type="button" disabled={!canMark} aria-pressed={on} title={on ? `${text} ${m.mode.toLowerCase()} — click to change` : `${text} is ${m[sess].toLowerCase()} — click to change`} onClick={() => toggleSession(p.personId, sess)}
                style={{ height: 28, padding: '0 10px', borderRadius: 999, fontSize: 11, fontWeight: 700, cursor: canMark ? 'pointer' : 'default', border: `1px solid ${on ? c : '#dbe4f2'}`, background: on ? bg : '#fff', color: on ? c : '#94a3b8' }}>{on ? '✓ ' : ''}{text}</button> })}</div>}
              {m && <span style={{ fontSize: 11, color: '#64748b' }}>{describe(m)}</span>}</div></td></tr> })}</tbody></table></div>}
        {!!people.length && (canMark ? <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}><button className="primary-button" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save attendance'}</button></div>
            : <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 12 }}>{dateLocked ? 'This day is locked (older than 30 days).' : 'You can view attendance but you do not have permission to mark it.'}</p>)}
        {sheet?.marked && <div className="att-history">
          <button type="button" className="att-history-toggle" onClick={() => setHistoryOpen(o => !o)}><History size={15} /> Attendance history · created {when(sheet.createdAt)}{sheet.updatedAt && sheet.updatedAt !== sheet.createdAt ? ` · last changed ${when(sheet.updatedAt)}` : ''} <span>{historyOpen ? 'Hide' : 'Show'}</span></button>
          {historyOpen && (!sheet.history?.length ? <p className="muted-line">No change history saved for this day yet (sheets saved before this update have only the created and last-changed time).</p>
            : <ul>{sheet.history.map((h, i) => <li key={i}><strong>{h.action === 'CREATED' ? 'Created' : 'Edited'}</strong> {when(h.at)}{h.byName ? ` by ${capWords(h.byName)}` : ''}
              {h.action === 'UPDATED' && (h.changes?.length ? <div className="att-history-changes">{h.changes.map((c, j) => <span key={j}>{capWords(c.name || 'Someone')}: {c.from} → {c.to}</span>)}</div> : <span className="muted-line"> (saved again, no change)</span>)}</li>)}</ul>)}
        </div>}
      </>}

      {tab === 'summary' && <><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}><span className="muted-line">{isStudent ? (takers.length ? `Attendance taken by: ${takers.map(t => capWords(t.name)).join(', ')}` : 'No attendance sheets marked in this range.') : ''}</span>
          <div style={{ display: 'flex', gap: 8 }}><button className="secondary-button" disabled={exporting || (isStudent && !classId) || !from || !to} onClick={downloadExcel}><FileSpreadsheet size={15} />{exporting ? 'Preparing…' : 'Download Excel'}</button>
            {isStudent && <button className="secondary-button" disabled={exporting || !classId || !from || !to} onClick={downloadAttendancePdf}><Download size={15} />{exporting ? 'Preparing PDF…' : 'Download class PDF'}</button>}</div></div>
        {summary === null ? <div className="empty-state">Loading…</div> : !summaryPeople.length ? <div className="empty-state">No people to show.</div> :
        <div className="table-scroll"><table className="data-table"><thead><tr><th>Name</th><th>Present days</th><th>Absent days</th><th>One session</th><th>Forenoon present</th><th>Afternoon present</th><th>Days marked</th><th>Attendance %</th></tr></thead>
          <tbody>{summaryPeople.map(p => { const s = summary[p.personId] || {}; return <tr key={p.personId}><td><strong>{capWords(p.name)}</strong><span className="muted-line">{p.idNo}</span></td><td>{s.PRESENT || 0}</td><td>{s.ABSENT || 0}</td><td>{s.PARTIAL || 0}</td><td>{s.FORENOON_PRESENT || 0}</td><td>{s.AFTERNOON_PRESENT || 0}</td><td>{s.total || 0}</td>
            <td><strong className={s.total && s.percentage < 75 ? 'danger-text' : ''}>{s.total ? `${s.percentage}%` : '—'}</strong></td></tr> })}</tbody></table>
          <p style={{ fontSize: 12, color: '#94a3b8', marginTop: 10 }}>Attendance % counts both sessions of every day marked (forenoon + afternoon).</p></div>}</>}
    </section>
  </>
}
