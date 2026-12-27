import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { GraduationCap, Users, BookOpen, CalendarCheck, Wallet, RefreshCw, AlertTriangle, Clock3 } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { Trend, compactMoney, fmtDate, fmtDateTime, humanize, money, monthLabel, timeAgo } from '../../../components/common/ui'
import { api } from '../../../api/client'
import { useAuth } from '../../../context/AuthContext'
import AiInsightsPanel from './AiInsightsPanel'

const Kpi = ({ label, value, icon: Icon, tone, caption }) => <div className="stat-card"><div className="stat-top"><span>{label}</span><div className={`stat-icon ${tone}`}><Icon size={19} /></div></div><div className="stat-value">{value}</div><div className="stat-bottom"><span>{caption}</span></div></div>
const Panel = ({ title, sub, link, children }) => <section className="panel"><div className="panel-heading"><div><h3>{title}</h3>{sub && <p>{sub}</p>}</div>{link && <Link className="text-link" to={link[0]}>{link[1]}</Link>}</div>{children}</section>
const Empty = ({ children }) => <div className="empty-state">{children}</div>
const Usage = ({ label, used, max }) => { const pct = Math.min(100, Math.round((used / Math.max(1, max)) * 100)); return <div className="usage-line"><div><span>{label}</span><strong className={pct >= 90 ? 'danger-text' : ''}>{used.toLocaleString('en-IN')} / {max.toLocaleString('en-IN')}</strong></div><div className="progress"><i style={{ width: `${pct}%`, background: pct >= 90 ? '#c53030' : '#1d63ed' }} /></div></div> }

const QUICK = [['STUDENTS', 'Add student', '/school/students'], ['FEES', 'Fee invoices', '/school/fee-invoices'], ['ADMISSIONS', 'Admissions', '/school/admissions'], ['EXAMS', 'Exams', '/school/exams'], ['NOTIFICATIONS', 'Send notice', '/school/notifications'], ['LEAVE', 'Leave requests', '/school/leaves']]

export default function SchoolDashboardPage() {
  const { user } = useAuth()
  const showFees = user?.role !== 'TEACHER'
  const [d, setD] = useState(null), [err, setErr] = useState(''), [branches, setBranches] = useState([]), [branchId, setBranchId] = useState('')
  const [attTab, setAttTab] = useState('STUDENT')   // Today's attendance: Students / Staff tabs
  useEffect(() => { api('/branches').then(r => setBranches(r.data.items)).catch(() => {}) }, [])
  const load = useCallback(async (quiet = false) => {
    if (!quiet) setD(null)
    try {
      const response = await api(`/school/dashboard${branchId ? `?branchId=${branchId}` : ''}`)
      const data = { ...response.data }
      if (data.teachers === undefined) {
        try {
          const teachers = await api(`/school/teachers?limit=1${branchId ? `&branchId=${branchId}` : ''}`)
          data.teachers = teachers.data.pagination?.total ?? teachers.data.items.length
        } catch { /* the dashboard can still render when staff access is restricted */ }
      }
      setD(data)
      setErr('')
    } catch (error) { setErr(error.message) }
  }, [branchId])
  useEffect(() => { load(); const t = setInterval(() => load(true), 60000); return () => clearInterval(t) }, [load])

  if (!d) return <div className="dashboard-page"><PageHeader title="School dashboard" description="Loading…" />
    {err ? <div className="form-error dash-error"><span>{err}</span><button className="secondary-button" onClick={() => load()}>Try again</button></div> : <><div className="kpi-row">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: 110 }} />)}</div><div className="skeleton" style={{ height: 280 }} /></>}</div>

  const sub = d.subscription, at = d.attendance?.today, staffAt = d.staffAttendance?.today, fees = showFees ? d.fees : null
  const kpis = [
    d.people && ['Active students', d.people.students.toLocaleString('en-IN'), GraduationCap, 'violet', `${d.people.classes} class(es)`],
    d.teachers !== undefined && ['Staff', d.teachers.toLocaleString('en-IN'), Users, 'green', d.parents !== undefined ? `${d.parents} parent(s) on record` : 'on staff'],
    d.attendance && ['Student attendance', at.percentage == null ? '—' : `${at.percentage}%`, CalendarCheck, 'blue', at.marked ? `${at.present} present · ${at.absent} absent${at.partial ? ` · ${at.partial} one session` : ''}` : `Not marked yet (${at.classesMarked}/${at.classes} classes)`],
    d.staffAttendance && ['Staff attendance', staffAt.percentage == null ? '—' : `${staffAt.percentage}%`, Users, 'green', `${staffAt.present} present · ${staffAt.absent} absent · ${staffAt.marked}/${staffAt.staff} staff marked`],
    fees && ['Fees collected', compactMoney(fees.collected), Wallet, 'orange', `${fees.collectionRate}% of ${compactMoney(fees.billed)} billed`],
  ].filter(Boolean)
  const links = QUICK.filter(([m]) => sub.modules.includes(m) && (showFees || m !== 'FEES'))

  return <div className="dashboard-page">
    <PageHeader eyebrow={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).toUpperCase()} title={d.school?.name || 'School dashboard'} description={`${[d.school?.city, d.school?.state].filter(Boolean).join(', ') || 'Your school'} · live numbers for today`}
      action={<>{branches.length > 1 && <select className="plain-input" style={{ width: 200 }} value={branchId} onChange={e => setBranchId(e.target.value)}><option value="">All branches</option>{branches.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}</select>}
        <button className="secondary-button" onClick={() => load()}><RefreshCw size={15} /> Refresh</button></>} />
    {err && <div className="form-error">{err}</div>}
    {sub.daysLeft <= 30 && <div className="welcome-strip" style={{ background: '#fff7ed', borderColor: '#fed7aa' }}><div className="welcome-icon" style={{ background: '#ffedd5', color: '#c2410c' }}><AlertTriangle size={20} /></div><div><strong>Your {sub.plan} plan ends in {sub.daysLeft} day(s)</strong><span>It expires on {fmtDate(sub.endDate)}. Contact the platform owner to renew so your school keeps access.</span></div></div>}
    {!!kpis.length && <div className={`kpi-row${d.staffAttendance ? ' with-staff-attendance' : ''}`}>{kpis.map(([l, v, I, t, c]) => <Kpi key={l} label={l} value={v} icon={I} tone={t} caption={c} />)}</div>}
    {showFees && <AiInsightsPanel />}

    <div className="dashboard-grid">
      {fees ? <Panel title="Fee collection" sub="Payments received in the last 6 months" link={['/school/fee-invoices', 'Open invoices']}>
        <div className="revenue-summary"><strong>{money(fees.due)}</strong><small>still due · {fees.overdueInvoices} overdue invoice(s)</small></div>
        <div className="progress" style={{ height: 10, margin: '12px 0 4px' }}><i style={{ width: `${fees.collectionRate}%`, background: '#1d63ed' }} /></div>
        <div className="chart-wrap" style={{ height: 210 }}><ResponsiveContainer><BarChart data={fees.byMonth.map(m => ({ ...m, label: monthLabel(m.month) }))}><CartesianGrid stroke="#e3ebf7" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} /><YAxis width={52} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={compactMoney} /><Tooltip formatter={v => [money(v), 'Collected']} /><Bar dataKey="value" fill="#1d63ed" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
      </Panel> : d.people ? <Panel title="Students by class" link={['/school/classes', 'Classes']}><div className="chart-wrap" style={{ height: 250 }}>{d.people.studentsByClass.length ? <ResponsiveContainer><BarChart data={d.people.studentsByClass}><CartesianGrid stroke="#e3ebf7" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="students" fill="#1d63ed" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer> : <Empty>No students yet.</Empty>}</div></Panel> : <Panel title="Welcome"><Empty>Your plan does not include dashboard widgets yet.</Empty></Panel>}

      <Panel title="Your subscription" sub={`${sub.plan} plan`}>
        <div className="plan-total"><strong>{sub.daysLeft}</strong><span>day(s) left · ends {fmtDate(sub.endDate)}</span></div>
        <Usage label="Students" used={sub.usage.students} max={sub.usage.maxStudents} /><Usage label="Branches" used={sub.usage.branches} max={sub.usage.maxBranches} />
        <div className="plan-foot"><span>{sub.modules.length} module(s) in your plan</span></div>
        {!!links.length && <div className="quick-links">{links.map(([, l, to]) => <Link key={to} to={to}>{l}</Link>)}</div>}
      </Panel>
    </div>

    <div className="dashboard-grid lower-grid">
      {(d.attendance || d.staffAttendance) && (() => {
        // sheet 27 Dec #58: two clear tabs – Students and Staff – always shown
        const tab = attTab === 'STAFF' ? 'STAFF' : 'STUDENT'
        const src = tab === 'STAFF' ? d.staffAttendance : d.attendance, t = src?.today
        const pct = x => (x?.today?.percentage == null ? '—' : `${x.today.percentage}%`)
        return <Panel title={tab === 'STAFF' ? "Today's staff attendance" : "Today's student attendance"} sub="% of forenoon + afternoon sessions attended">
          <div className="att-tabs chip-row" role="tablist" data-testid="att-tabs">
            <button role="tab" aria-selected={tab === 'STUDENT'} className={tab === 'STUDENT' ? 'on' : ''} onClick={() => setAttTab('STUDENT')}>Students <b>{pct(d.attendance)}</b></button>
            <button role="tab" aria-selected={tab === 'STAFF'} className={tab === 'STAFF' ? 'on' : ''} onClick={() => setAttTab('STAFF')}>Staff <b>{pct(d.staffAttendance)}</b></button>
          </div>
          {!src ? <p className="muted-line" style={{ padding: '18px 4px' }}>{tab === 'STAFF' ? 'Staff attendance is not part of your plan.' : 'Student attendance is not part of your plan.'}</p> : <>
          <div className="att-today">
            <div><strong>{t.percentage == null ? '—' : `${t.percentage}%`}</strong><span>today</span></div>
            <div><strong>{t.present}</strong><span>present</span></div>
            <div><strong>{t.absent}</strong><span>absent</span></div>
            <div><strong>{t.partial}</strong><span>one session</span></div>
            <div><strong>{tab === 'STAFF' ? `${t.marked}/${t.staff}` : `${t.classesMarked}/${t.classes}`}</strong><span>{tab === 'STAFF' ? 'staff marked' : 'classes marked'}</span></div>
          </div>
          <div className="chart-wrap" style={{ height: 190 }}><ResponsiveContainer><LineChart data={src.last7Days.map(x => ({ ...x, label: x.date.slice(5) }))}><CartesianGrid stroke="#e3ebf7" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11 }} /><YAxis domain={[0, 100]} width={34} tick={{ fontSize: 11 }} /><Tooltip formatter={v => [v == null ? 'No data' : `${v}%`, 'Present']} /><Line dataKey="percentage" stroke={tab === 'STAFF' ? '#16825a' : '#1d63ed'} strokeWidth={3} dot={{ r: 3 }} connectNulls /></LineChart></ResponsiveContainer></div>
          <div className="quick-links"><Link to={tab === 'STAFF' ? '/school/staff-attendance' : '/school/attendance'}>Open {tab === 'STAFF' ? 'staff' : 'student'} attendance</Link></div>
          </>}
        </Panel>
      })()}
      {d.people && fees && <Panel title="Students by class" link={['/school/students', 'Students']}><div className="chart-wrap" style={{ height: 210 }}>{d.people.studentsByClass.length ? <ResponsiveContainer><BarChart data={d.people.studentsByClass}><CartesianGrid stroke="#e3ebf7" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} width={30} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="students" fill="#22b8f0" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer> : <Empty>No students yet.</Empty>}</div></Panel>}
    </div>

    <div className="dashboard-grid lower-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))' }}>
      {fees && <Panel title="Recent payments" link={['/school/fee-invoices', 'All']}>{fees.recentPayments.length ? <div className="list-rows">{fees.recentPayments.map((p, i) => <div key={i}><span><strong>{p.student || 'Student'}</strong><small>{p.mode} · {timeAgo(p.paidAt)}</small></span><strong>{money(p.amount)}</strong></div>)}</div> : <Empty>No payments yet.</Empty>}</Panel>}
      {d.admissions && <Panel title="Admissions" sub={`${d.admissions.pending} awaiting decision`} link={['/school/admissions', 'Open']}>{Object.keys(d.admissions.byStatus).length ? <div className="list-rows">{Object.entries(d.admissions.byStatus).map(([k, v]) => <div key={k}><span>{humanize(k)}</span><strong>{v}</strong></div>)}</div> : <Empty>No applications yet.</Empty>}</Panel>}
      {d.leaves && <Panel title="Pending leave requests" sub={`${d.leaves.pending} waiting`} link={['/school/leaves', 'Review']}>{d.leaves.items.length ? <div className="list-rows">{d.leaves.items.map(l => <div key={l._id}><span><strong>{l.applicantName || (l.applicantType === 'STAFF' ? 'Staff' : 'Student')}</strong><small>{l.applicantType === 'STAFF' ? 'Staff' : 'Student'} · {l.reason || 'No reason given'}</small></span><span>{fmtDate(l.fromDate)}</span></div>)}</div> : <Empty>Nothing pending.</Empty>}</Panel>}
      {d.exams && <Panel title="Upcoming exams" link={['/school/exams', 'All exams']}>{d.exams.length ? <div className="list-rows">{d.exams.map(x => <div key={x._id}><span><strong>{x.name}</strong><small>{x.published ? 'Results published' : 'Not published'}</small></span><span>{fmtDate(x.startDate)}</span></div>)}</div> : <Empty>No upcoming exams.</Empty>}</Panel>}
      {d.events && <Panel title="Upcoming events" link={['/school/events', 'All events']}>{d.events.length ? <div className="list-rows">{d.events.map(x => <div key={x._id}><strong>{x.name}</strong><span>{fmtDate(x.date)}</span></div>)}</div> : <Empty>No upcoming events.</Empty>}</Panel>}
      {d.meetings && <Panel title="Upcoming meetings" link={['/school/meetings', 'All meetings']}>{d.meetings.length ? <div className="list-rows">{d.meetings.map(x => <div key={x._id}><strong>{x.title}</strong><span>{fmtDateTime(x.scheduledAt)}</span></div>)}</div> : <Empty>No meetings scheduled.</Empty>}</Panel>}
      {d.notices && <Panel title="Latest notices" link={['/school/notifications', 'All']}>{d.notices.length ? <div className="list-rows">{d.notices.map(x => <div key={x._id}><span><strong>{x.title}</strong><small>To {x.audience.toLowerCase()}</small></span><span>{timeAgo(x.createdAt)}</span></div>)}</div> : <Empty>No notices sent.</Empty>}</Panel>}
      {d.lowStock && <Panel title="Low stock" link={['/school/inventory', 'Inventory']}>{d.lowStock.length ? <div className="list-rows">{d.lowStock.map(x => <div key={x._id}><strong>{x.name}</strong><span className="danger-text">{x.quantity} {x.unit || ''} left</span></div>)}</div> : <Empty>Stock levels are fine.</Empty>}</Panel>}
      {d.people && <Panel title="Recently added students" link={['/school/students', 'All students']}>{d.people.recentStudents.length ? <div className="list-rows">{d.people.recentStudents.map(s => <div key={s._id}><span><strong>{s.name}</strong><small>{s.admissionNo}</small></span><span>{timeAgo(s.createdAt)}</span></div>)}</div> : <Empty>No students yet.</Empty>}</Panel>}
    </div>
    <div className="dashboard-footnote"><span><Clock3 size={14} /> Last updated {timeAgo(d.generatedAt)} · refreshes every minute</span></div>
  </div>
}
