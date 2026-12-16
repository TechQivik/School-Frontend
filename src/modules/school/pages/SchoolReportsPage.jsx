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
      {d && <button className="secondary-button" onClick={() => csv('students-by-class.csv', d.studentsByClass)}><Download size={16} /> Export CSV</button>}</>} />
    <ErrorBox msg={err} />
    {d && <><div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>{cards.map(([l, v]) => <div className="stat-card" key={l}><div className="stat-top">{l}</div><div className="stat-value">{v}</div></div>)}</div>
      <div className="dashboard-grid"><section className="panel"><div className="panel-heading"><div><h3>Students by class</h3></div></div><div className="chart-wrap" style={{ height: 260 }}>{d.studentsByClass.length ? <ResponsiveContainer><BarChart data={d.studentsByClass}><CartesianGrid stroke="#e3ebf7" vertical={false} /><XAxis dataKey="label" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="students" fill="#1d63ed" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer> : <div className="empty-state">No students yet.</div>}</div></section>
        <section className="panel"><div className="panel-heading"><div><h3>Fee collection</h3><p>{d.fees.collectionRate}% of billed fees collected</p></div></div><div className="progress" style={{ height: 14, marginTop: 24 }}><i style={{ width: `${d.fees.collectionRate}%`, background: '#1d63ed' }} /></div>
          <div className="panel-heading" style={{ marginTop: 28 }}><div><h3>Admissions</h3></div></div><div className="table-scroll"><table className="data-table"><tbody>{Object.entries(d.admissionsByStatus).map(([k, v]) => <tr key={k}><td>{k}</td><td style={{ textAlign: 'right' }}>{v}</td></tr>)}</tbody></table>{!Object.keys(d.admissionsByStatus).length && <div className="empty-state">No admissions yet.</div>}</div></section></div></>}</>
}
