import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, NoAccess, money, usePerm } from '../../../components/common/ui'
import { api } from '../../../api/client'

const csv = (name, rows) => { if (!rows.length) return; const keys = Object.keys(rows[0]); const body = [keys.join(','), ...rows.map(r => keys.map(k => `"${String(r[k] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv' })); a.download = name; a.click() }
export default function SchoolReportsPage() {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [branches, setBranches] = useState([]), [branchId, setBranchId] = useState('')
  useEffect(() => { api('/branches').then(r => setBranches(r.data.items)).catch(() => {}) }, [])
  useEffect(() => { setD(null); api(`/school/reports/overview${branchId ? `?branchId=${branchId}` : ''}`).then(r => { setD(r.data); setErr('') }).catch(e => setErr(e.message)) }, [branchId])
  const { loaded, can } = usePerm('REPORTS')
  const cards = d && [['Active students', d.totals.students], ['Teachers', d.totals.teachers], ['Fees billed', money(d.fees.billed)], ['Fees collected', money(d.fees.collected)], ['Fees due', money(d.fees.due)], ['Attendance (30 days)', d.attendanceLast30Days.presentPercentage == null ? '—' : d.attendanceLast30Days.presentPercentage + '%']]
  if (loaded && !can('view')) return <><PageHeader title="Reports & analytics" description="" /><NoAccess what="Reports" /></>
  return <><PageHeader title="Reports & analytics" description="Live numbers for your school." action={<>{branches.length > 1 && <select className="plain-input" style={{ width: 200 }} value={branchId} onChange={e => setBranchId(e.target.value)}><option value="">All branches</option>{branches.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}</select>}
      {d && <div style={{ display: 'flex', gap: 8 }}>
        <button className="secondary-button" onClick={() => csv('academic-by-class.csv', d.academicByClass)}><Download size={16} /> Academic CSV</button>
        <button className="secondary-button" onClick={() => csv('activities-by-class.csv', d.activitiesByClass.map(row => ({ ...row, categories: Object.entries(row.categories).map(([category, count]) => `${category}: ${count}`).join('; ') })))}><Download size={16} /> Activities CSV</button>
      </div>}</>} />
    <ErrorBox msg={err} />
    {d && <><div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>{cards.map(([l, v]) => <div className="stat-card" key={l}><div className="stat-top">{l}</div><div className="stat-value">{v}</div></div>)}</div>
      <div className="dashboard-grid"><section className="panel"><div className="panel-heading"><div><h3>Students by class</h3></div></div><div className="chart-wrap" style={{ height: 260 }}>{d.studentsByClass.length ? <ResponsiveContainer><BarChart data={d.studentsByClass}><CartesianGrid stroke="#e3ebf7" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="students" fill="#1d63ed" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer> : <div className="empty-state">No students yet.</div>}</div></section>
        <section className="panel"><div className="panel-heading"><div><h3>Fee collection</h3><p>{d.fees.collectionRate}% of billed fees collected</p></div></div><div className="progress" style={{ height: 14, marginTop: 24 }}><i style={{ width: `${d.fees.collectionRate}%`, background: '#1d63ed' }} /></div>
          <div className="panel-heading" style={{ marginTop: 28 }}><div><h3>Admissions</h3></div></div><div className="table-scroll"><table className="data-table"><tbody>{Object.entries(d.admissionsByStatus).map(([k, v]) => <tr key={k}><td>{k}</td><td style={{ textAlign: 'right' }}>{v}</td></tr>)}</tbody></table>{!Object.keys(d.admissionsByStatus).length && <div className="empty-state">No admissions yet.</div>}</div></section></div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading"><div><h3>Academic performance by class</h3><p>Published exam marks and subject pass rates.</p></div></div>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>Class</th><th>Students</th><th>Average</th><th>Pass rate</th><th>Exams</th><th>Marks entered</th></tr></thead>
            <tbody>{d.academicByClass.map(row => <tr key={row.label}><td>{row.label}</td><td>{row.students}</td><td>{row.averagePercentage == null ? '—' : `${row.averagePercentage}%`}</td><td>{row.passRate == null ? '—' : `${row.passRate}%`}</td><td>{row.exams}</td><td>{row.marksEntered}</td></tr>)}</tbody>
          </table>{!d.academicByClass.length && <div className="empty-state">No class data available.</div>}</div>
        </section>
        <section className="panel">
          <div className="panel-heading"><div><h3>Activities by class</h3><p>Daily activity records and student achievements.</p></div></div>
          <div className="table-scroll"><table className="data-table"><thead><tr><th>Class</th><th>Daily activities</th><th>Achievements</th><th>Categories</th></tr></thead>
            <tbody>{d.activitiesByClass.map(row => <tr key={row.label}><td>{row.label}</td><td>{row.dailyActivities}</td><td>{row.achievements}</td><td>{Object.entries(row.categories).map(([category, count]) => `${category.replaceAll('_', ' ')} (${count})`).join(', ') || '—'}</td></tr>)}</tbody>
          </table>{!d.activitiesByClass.length && <div className="empty-state">No activity records available.</div>}</div>
        </section>
      </div></>}</>
}
