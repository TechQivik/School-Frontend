import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts'
import { Download } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, money } from '../../../components/common/ui'
import { api } from '../../../api/client'

const COLORS = ['#1d63ed', '#22b8f0', '#0a2463', '#60a5fa', '#0f9f6e', '#f0a020']
const csv = (name, rows) => { if (!rows.length) return; const keys = Object.keys(rows[0]); const body = [keys.join(','), ...rows.map(r => keys.map(k => `"${String(r[k] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv' })); a.download = name; a.click() }

export default function ReportsPage() {
  const [d, setD] = useState(null), [err, setErr] = useState('')
  useEffect(() => { api('/admin/reports/overview').then(r => setD(r.data)).catch(e => setErr(e.message)) }, [])
  if (!d) return <ErrorBox msg={err || ''} />
  const t = d.totals
  const cards = [['Schools', t.schools], ['Active subscriptions', t.activeSubscriptions], ['Students', t.students], ['Staff', t.teachers], ['Monthly recurring revenue', money(t.mrr)], ['Annual run-rate', money(t.arr)]]
  return <><PageHeader exportable={false} title="Reports & analytics" description="Live numbers across every school on the platform."
    action={<button className="secondary-button" onClick={() => csv('platform-revenue.csv', d.revenueByMonth.map(r => ({ month: r.month, revenue: r.value })))}><Download size={16} /> Export revenue CSV</button>} />
    <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}>{cards.map(([l, v]) => <div className="stat-card" key={l}><div className="stat-top">{l}</div><div className="stat-value">{v}</div></div>)}</div>
    <div className="dashboard-grid">
      <section className="panel"><div className="panel-heading"><div><h3>Subscription revenue</h3><p>Booked by start month, last 12 months</p></div></div><div className="chart-wrap" style={{ height: 260 }}><ResponsiveContainer><LineChart data={d.revenueByMonth}><CartesianGrid stroke="#e3ebf7" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip formatter={v => money(v)} /><Line dataKey="value" name="Revenue" stroke="#1d63ed" strokeWidth={3} dot={{ r: 3 }} /></LineChart></ResponsiveContainer></div></section>
      <section className="panel"><div className="panel-heading"><div><h3>Active plans</h3><p>Schools per plan</p></div></div><div className="chart-wrap" style={{ height: 260 }}>{d.planDistribution.length ? <ResponsiveContainer><PieChart><Pie data={d.planDistribution} dataKey="schools" nameKey="plan" innerRadius={55} outerRadius={90} paddingAngle={3}>{d.planDistribution.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer> : <div className="empty-state">No active subscriptions.</div>}</div></section>
    </div>
    <div className="dashboard-grid">
      <section className="panel"><div className="panel-heading"><div><h3>New schools</h3><p>Onboarded per month</p></div></div><div className="chart-wrap" style={{ height: 240 }}><ResponsiveContainer><BarChart data={d.newSchoolsByMonth}><CartesianGrid stroke="#e3ebf7" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="value" name="Schools" fill="#22b8f0" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></section>
      <section className="panel"><div className="panel-heading"><div><h3>Top schools by students</h3></div><button className="secondary-button" style={{ height: 32 }} onClick={() => csv('top-schools.csv', d.topSchools)}>CSV</button></div>
        <div className="table-scroll"><table className="data-table"><tbody>{d.topSchools.map(s => <tr key={s.name}><td><strong>{s.name}</strong></td><td style={{ textAlign: 'right' }}>{s.students}</td></tr>)}</tbody></table>{!d.topSchools.length && <div className="empty-state">No students yet.</div>}</div></section>
    </div>
    <div className="dashboard-grid">
      <section className="panel"><div className="panel-heading"><div><h3>Renewals due in 30 days</h3></div><button className="secondary-button" style={{ height: 32 }} onClick={() => csv('renewals.csv', d.expiringSoon)}>CSV</button></div>
        <div className="table-scroll"><table className="data-table"><thead><tr><th>School</th><th>Plan</th><th>Ends</th><th>Amount</th></tr></thead><tbody>{d.expiringSoon.map((s, i) => <tr key={i}><td><strong>{s.school}</strong></td><td>{s.plan}</td><td>{String(s.endDate).slice(0, 10)}</td><td>{money(s.amount)}</td></tr>)}</tbody></table>{!d.expiringSoon.length && <div className="empty-state">Nothing expiring soon.</div>}</div></section>
      <section className="panel"><div className="panel-heading"><div><h3>Classes by board</h3><p>Matric / CBSE / ICSE usage</p></div></div><div className="table-scroll"><table className="data-table"><tbody>{d.classesByBoard.map(b => <tr key={b.board}><td><span className="plan-tag standard">{b.board}</span></td><td style={{ textAlign: 'right' }}>{b.classes} class(es)</td></tr>)}</tbody></table>{!d.classesByBoard.length && <div className="empty-state">No classes yet.</div>}</div></section>
    </div></>
}
