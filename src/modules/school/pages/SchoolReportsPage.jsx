import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CalendarCheck, Download, GraduationCap, Users, Wallet } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, NoAccess, money, usePerm } from '../../../components/common/ui'
import { api } from '../../../api/client'

const csv = (name, rows, headers = {}) => { if (!rows.length) return; const keys = Object.keys(rows[0]); const escape = value => `"${String(value ?? '').replace(/"/g, '""')}"`; const body = [keys.map(key => escape(headers[key] || key)).join(','), ...rows.map(row => keys.map(key => escape(row[key])).join(','))].join('\n'); const url = URL.createObjectURL(new Blob([body], { type: 'text/csv' })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url) }
const reportHeaders = {
  classSummary: { label: 'Class', students: 'Students' },
  academic: { label: 'Class', students: 'Students', averagePercentage: 'Average', passRate: 'Pass rate', exams: 'Exams', marksEntered: 'Marks entered' },
  fees: { label: 'Class', category: 'Category', invoices: 'Invoices', billed: 'Billed', collected: 'Collected', due: 'Due' },
  activities: { label: 'Class', dailyActivities: 'Daily activities', achievements: 'Achievements', categories: 'Categories' },
  feedbackClass: { label: 'Class / scope', count: 'Responses', averageRating: 'Average rating', open: 'Open' },
  feedbackCategory: { category: 'Category', count: 'Responses', averageRating: 'Average rating', open: 'Open' },
  admissions: { status: 'Status', count: 'Count' },
}
export default function SchoolReportsPage() {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [branches, setBranches] = useState([]), [branchId, setBranchId] = useState('')
  useEffect(() => { api('/branches').then(r => setBranches(r.data.items)).catch(() => {}) }, [])
  useEffect(() => { setD(null); api(`/school/reports/overview${branchId ? `?branchId=${branchId}` : ''}`).then(r => { setD(r.data); setErr('') }).catch(e => setErr(e.message)) }, [branchId])
  const { loaded, can } = usePerm('REPORTS')
  const cards = d && [
    ['Active students', d.totals.students, GraduationCap, 'violet'],
    ['Staff', d.totals.teachers, Users, 'green'],
    ['Fees billed', money(d.fees.billed), Wallet, 'blue'],
    ['Fees collected', money(d.fees.collected), Wallet, 'green'],
    ['Fees due', money(d.fees.due), Wallet, 'orange'],
    ['Attendance (30 days)', d.attendanceLast30Days.presentPercentage == null ? '—' : d.attendanceLast30Days.presentPercentage + '%', CalendarCheck, 'blue'],
  ]
  if (loaded && !can('view')) return <><PageHeader title="Reports & analytics" description="" /><NoAccess what="Reports" /></>
  return <><PageHeader exportable={false} title="Reports & analytics" description="Live numbers for your school." action={<div className="report-header-actions">{branches.length > 1 && <select className="plain-input" value={branchId} onChange={e => setBranchId(e.target.value)}><option value="">All branches</option>{branches.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}</select>}
      {d && <div className="report-export-buttons">
        <button className="secondary-button" onClick={() => csv('academic-performance-by-class.csv', d.academicByClass, reportHeaders.academic)}><Download size={16} /> Academic CSV</button>
        <button className="secondary-button" onClick={() => csv('fee-collection-by-class.csv', d.feesByClass, reportHeaders.fees)}><Download size={16} /> Fees CSV</button>
        <button className="secondary-button" onClick={() => csv('activities-by-class.csv', d.activitiesByClass.map(row => ({ ...row, categories: Object.entries(row.categories).map(([category, count]) => `${category}: ${count}`).join('; ') })), reportHeaders.activities)}><Download size={16} /> Activities CSV</button>
        <button className="secondary-button" onClick={() => csv('feedback-by-class.csv', d.feedbackByClass, reportHeaders.feedbackClass)}><Download size={16} /> Feedback CSV</button>
      </div>}</div>} />
    <ErrorBox msg={err} />
    {d && <><div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))' }}>{cards.map(([l, v, Icon, tone]) => <div className="stat-card" key={l}><div className="stat-top"><span>{l}</span><div className={`stat-icon ${tone}`}><Icon size={18} /></div></div><div className="stat-value">{v}</div></div>)}</div>
      <div className="dashboard-grid">      <section className="panel"><div className="panel-heading"><div><h3>Students by class</h3></div><button className="secondary-button" style={{ height: 32 }} onClick={() => csv('students-by-class.csv', d.studentsByClass, reportHeaders.classSummary)}><Download size={15} /> CSV</button></div><div className="chart-wrap" style={{ height: 260 }}>{d.studentsByClass.length ? <ResponsiveContainer><BarChart data={d.studentsByClass}><CartesianGrid stroke="#e3ebf7" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="students" fill="#1d63ed" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer> : <div className="empty-state">No students yet.</div>}</div></section>
        <section className="panel"><div className="panel-heading"><div><h3>Fee collection</h3><p>{d.fees.collectionRate}% of billed fees collected</p></div></div><div className="progress" style={{ height: 14, marginTop: 24 }}><i style={{ width: `${d.fees.collectionRate}%`, background: '#1d63ed' }} /></div>
          <div className="panel-heading" style={{ marginTop: 28 }}><div><h3>Admissions</h3></div><button className="secondary-button" style={{ height: 32 }} onClick={() => csv('admissions-by-status.csv', Object.entries(d.admissionsByStatus).map(([status, count]) => ({ status, count })), reportHeaders.admissions)}><Download size={15} /> CSV</button></div><div className="table-scroll"><table className="data-table"><thead><tr><th>Status</th><th>Count</th></tr></thead><tbody>{Object.entries(d.admissionsByStatus).map(([k, v]) => <tr key={k}><td>{k}</td><td style={{ textAlign: 'right' }}>{v}</td></tr>)}</tbody></table>{!Object.keys(d.admissionsByStatus).length && <div className="empty-state">No admissions yet.</div>}</div></section></div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading"><div><h3>Fee collection by class</h3><p>Invoices grouped by class and fee category.</p></div><button className="secondary-button" style={{ height: 32 }} onClick={() => csv('fee-collection-by-class.csv', d.feesByClass, reportHeaders.fees)}><Download size={15} /> CSV</button></div>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>Class</th><th>Category</th><th>Invoices</th><th>Billed</th><th>Collected</th><th>Due</th></tr></thead>
            <tbody>{d.feesByClass.map((row, i) => <tr key={`${row.label}-${row.category}-${i}`}><td>{row.label}</td><td>{row.category}</td><td>{row.invoices}</td><td>{money(row.billed)}</td><td>{money(row.collected)}</td><td>{money(row.due)}</td></tr>)}</tbody>
          </table>{!d.feesByClass.length && <div className="empty-state">No class-wise fee data available.</div>}</div>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><h3>Academic performance by class</h3><p>Published exam marks and subject pass rates.</p></div><button className="secondary-button" style={{ height: 32 }} onClick={() => csv('academic-performance-by-class.csv', d.academicByClass, reportHeaders.academic)}><Download size={15} /> CSV</button></div>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>Class</th><th>Students</th><th>Average</th><th>Pass rate</th><th>Exams</th><th>Marks entered</th></tr></thead>
            <tbody>{d.academicByClass.map(row => <tr key={row.label}><td>{row.label}</td><td>{row.students}</td><td>{row.averagePercentage == null ? '—' : `${row.averagePercentage}%`}</td><td>{row.passRate == null ? '—' : `${row.passRate}%`}</td><td>{row.exams}</td><td>{row.marksEntered}</td></tr>)}</tbody>
          </table>{!d.academicByClass.length && <div className="empty-state">No class data available.</div>}</div>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><h3>Activities by class</h3><p>Daily activity records and student achievements.</p></div><button className="secondary-button" style={{ height: 32 }} onClick={() => csv('activities-by-class.csv', d.activitiesByClass.map(row => ({ ...row, categories: Object.entries(row.categories).map(([category, count]) => `${category}: ${count}`).join('; ') })), reportHeaders.activities)}><Download size={15} /> CSV</button></div>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>Class</th><th>Daily activities</th><th>Achievements</th><th>Categories</th></tr></thead>
            <tbody>{d.activitiesByClass.map(row => <tr key={row.label}><td>{row.label}</td><td>{row.dailyActivities}</td><td>{row.achievements}</td><td>{Object.entries(row.categories).map(([category, count]) => `${category.replaceAll('_', ' ')} (${count})`).join(', ') || '—'}</td></tr>)}</tbody>
          </table>{!d.activitiesByClass.length && <div className="empty-state">No activity records available.</div>}</div>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><h3>Feedback by class</h3><p>Submitted ratings and unresolved feedback.</p></div><button className="secondary-button" style={{ height: 32 }} onClick={() => csv('feedback-by-class.csv', d.feedbackByClass, reportHeaders.feedbackClass)}><Download size={15} /> CSV</button></div>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>Class / scope</th><th>Responses</th><th>Average rating</th><th>Open</th></tr></thead>
            <tbody>{d.feedbackByClass.map(row => <tr key={row.label}><td>{row.label}</td><td>{row.count}</td><td>{row.averageRating} / 5</td><td>{row.open}</td></tr>)}</tbody>
          </table>{!d.feedbackByClass.length && <div className="empty-state">No feedback has been submitted yet.</div>}</div>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><h3>Feedback by category</h3><p>Helps identify school-wide themes.</p></div><button className="secondary-button" style={{ height: 32 }} onClick={() => csv('feedback-by-category.csv', d.feedbackByCategory, reportHeaders.feedbackCategory)}><Download size={15} /> CSV</button></div>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>Category</th><th>Responses</th><th>Average rating</th><th>Open</th></tr></thead>
            <tbody>{d.feedbackByCategory.map(row => <tr key={row.category}><td>{row.category}</td><td>{row.count}</td><td>{row.averageRating} / 5</td><td>{row.open}</td></tr>)}</tbody>
          </table>{!d.feedbackByCategory.length && <div className="empty-state">No feedback has been submitted yet.</div>}</div>
        </section>
      </div></>}</>
}
