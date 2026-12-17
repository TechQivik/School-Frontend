import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, School, CreditCard, IndianRupee, TrendingUp, Plus, Download, CalendarDays, CheckCircle2, Clock3, AlertTriangle, XCircle, RefreshCw } from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import PageHeader from '../../../components/common/PageHeader'
import { Trend, compactMoney, downloadCsv, fmtDate, initials, money, monthLabel, timeAgo } from '../../../components/common/ui'
import { api } from '../../../api/client'

const PLAN_COLORS = ['#2563eb', '#60a5fa', '#22b8f0', '#0f9f6e', '#f0a020', '#8b5cf6']
const AVATAR = ['mint', 'lavender', 'peach', 'blue']
const ACTIVITY = {
  SCHOOL_CREATED: [School, 'purple'], SUBSCRIPTION_ASSIGNED: [CreditCard, 'green'],
  SUBSCRIPTION_CANCELLED: [XCircle, 'orange'], SUBSCRIPTION_EXPIRED: [AlertTriangle, 'orange'],
}
const RANGES = [['12m', 'Last 12 months'], ['6m', 'Last 6 months'], ['ytd', 'This year']]

function StatCard({ label, value, change, icon: Icon, tone, caption }) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><div className={`stat-icon ${tone}`}><Icon size={19} /></div></div>
    <div className="stat-value">{value}</div><div className="stat-bottom"><Trend change={change} /><span>{caption}</span></div></div>
}

export default function SuperAdminDashboard() {
  const navigate = useNavigate()
  const [range, setRange] = useState('12m'), [d, setD] = useState(null), [err, setErr] = useState(''), [loading, setLoading] = useState(true)
  const load = useCallback((quiet = false) => {
    if (!quiet) setLoading(true)
    return api(`/admin/dashboard?range=${range}`).then(r => { setD(r.data); setErr('') }).catch(e => setErr(e.message)).finally(() => setLoading(false))
  }, [range])
  useEffect(() => { load(); const t = setInterval(() => load(true), 60000); return () => clearInterval(t) }, [load])

  if (!d) return <div className="dashboard-page">
    <PageHeader title="Welcome Super Admin 👋" description="Loading your school network…" />
    {err ? <div className="form-error dash-error"><span>{err}</span><button className="secondary-button" onClick={() => load()}>Try again</button></div>
      : <><div className="stats-grid">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: 118 }} />)}</div><div className="skeleton" style={{ height: 300 }} /></>}
  </div>

  const pending = d.schoolsByStatus.PENDING, expiring = d.expiringSoon.length
  const exportReport = () => downloadCsv(`dashboard-${new Date().toISOString().slice(0, 10)}.csv`, [
    { section: 'Totals', label: 'Total schools', value: d.totals.schools.value }, { section: 'Totals', label: 'Active subscriptions', value: d.totals.activeSubscriptions.value },
    { section: 'Totals', label: 'Monthly recurring revenue', value: d.totals.mrr.value }, { section: 'Totals', label: 'Total students', value: d.totals.students.value },
    ...d.plans.items.map(p => ({ section: 'Plans', label: p.plan, value: p.schools })),
    ...d.revenue.byMonth.map(m => ({ section: 'Revenue', label: m.month, value: m.value })),
    ...d.recentSchools.map(s => ({ section: 'Recent schools', label: s.name, value: `${s.plan || 'No plan'} / ${s.students} students / ${s.status}` })),
  ])
  const strip = pending > 0
    ? { text: `${pending} school(s) are waiting for approval.`, to: '/super-admin/schools?status=PENDING', cta: 'Review pending schools' }
    : expiring > 0 ? { text: `${expiring} subscription(s) will renew within 30 days.`, to: '/super-admin/subscriptions', cta: 'View subscriptions' }
      : { text: `${d.schoolsByStatus.ACTIVE} school(s) active. Nothing needs your attention right now.`, to: '/super-admin/schools', cta: 'View schools' }
  const barMax = Math.max(1, ...d.plans.items.map(p => p.schools))

  return <div className="dashboard-page">
    <PageHeader eyebrow={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).toUpperCase()} title="Welcome Super Admin 👋" description="Here’s what’s happening across your school network today."
      action={<><button className="secondary-button" onClick={exportReport}><Download size={16} /> Export report</button><button className="primary-button" onClick={() => navigate('/super-admin/schools')}><Plus size={17} /> Add new school</button></>} />
    <div className="welcome-strip"><div className="welcome-icon"><TrendingUp size={20} /></div><div><strong>{pending > 0 ? 'Action needed' : 'Your school network'}</strong><span>{strip.text}</span></div><button onClick={() => navigate(strip.to)}>{strip.cta} <ArrowUpRight size={15} /></button></div>
    {err && <div className="form-error">{err}</div>}
    <div className="stats-grid">
      <StatCard label="Total schools" value={d.totals.schools.value.toLocaleString('en-IN')} change={d.totals.schools.change} icon={School} tone="violet" caption="vs. last month" />
      <StatCard label="Active subscriptions" value={d.totals.activeSubscriptions.value.toLocaleString('en-IN')} change={d.totals.activeSubscriptions.change} icon={CreditCard} tone="green" caption="vs. last month" />
      <StatCard label="Monthly recurring revenue" value={compactMoney(d.totals.mrr.value)} change={d.totals.mrr.change} icon={IndianRupee} tone="orange" caption="vs. last month" />
      <StatCard label="Total students" value={d.totals.students.value.toLocaleString('en-IN')} change={d.totals.students.change} icon={TrendingUp} tone="blue" caption="across all schools" />
    </div>
    <div className="dashboard-grid">
      <section className="panel revenue-panel"><div className="panel-heading"><div><h3>Revenue overview</h3><p>Subscription revenue booked by start month</p></div>
        <select value={range} onChange={e => setRange(e.target.value)}>{RANGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <div className="revenue-summary"><strong>{money(d.revenue.thisMonth)}</strong><Trend change={d.revenue.change} /><small>booked this month · {money(d.revenue.total)} in this range</small></div>
        <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={d.revenue.byMonth.map(m => ({ ...m, label: monthLabel(m.month) }))} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <defs><linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2563eb" stopOpacity={0.2} /><stop offset="100%" stopColor="#2563eb" stopOpacity={0.01} /></linearGradient></defs>
          <CartesianGrid stroke="#e3ebf7" vertical={false} /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} />
          <YAxis axisLine={false} tickLine={false} width={56} tick={{ fill: '#64748b', fontSize: 11 }} tickFormatter={compactMoney} />
          <Tooltip formatter={v => [money(v), 'Revenue']} labelFormatter={(_, p) => p?.[0]?.payload?.month} contentStyle={{ border: '1px solid #e3ebf7', borderRadius: 12, fontSize: 12 }} />
          <Area type="monotone" dataKey="value" stroke="#2563eb" strokeWidth={2.5} fill="url(#revFill)" /></AreaChart></ResponsiveContainer></div>
      </section>
      <section className="panel plan-panel"><div className="panel-heading"><div><h3>Subscription plans</h3><p>Active school distribution</p></div></div>
        <div className="plan-total"><strong>{d.plans.total}</strong><span>Active subscriptions</span></div>
        <div className="plan-bars">{d.plans.items.map((p, i) => <div key={p.plan}><div className="plan-bar-label"><span><i className="dot" style={{ background: PLAN_COLORS[i % PLAN_COLORS.length] }} /> {p.plan}</span><strong>{p.schools} <small>school(s) · {p.percent}%</small></strong></div>
          <div className="progress"><i style={{ width: `${(p.schools / barMax) * 100}%`, background: PLAN_COLORS[i % PLAN_COLORS.length] }} /></div></div>)}
          {!d.plans.items.length && <div className="empty-state">No active subscriptions yet.</div>}</div>
        <div className="plan-foot"><span><CheckCircle2 size={15} /> {d.renewalRate == null ? 'Renewal rate: not enough data' : `${d.renewalRate}% renewal rate (last 90 days)`}</span><Link to="/super-admin/plans">Manage plans</Link></div>
      </section>
    </div>
    <div className="dashboard-grid lower-grid">
      <section className="panel schools-panel"><div className="panel-heading"><div><h3>Recently added schools</h3><p>Latest schools in your network</p></div><Link to="/super-admin/schools" className="text-link">View all schools <ArrowUpRight size={14} /></Link></div>
        <div className="table-scroll"><table className="data-table"><thead><tr><th>School</th><th>Plan</th><th>Students</th><th>Status</th></tr></thead>
          <tbody>{d.recentSchools.map((s, i) => <tr key={s.id} style={{ cursor: 'pointer' }} onClick={() => navigate('/super-admin/schools')}>
            <td><div className="school-cell"><div className={`school-avatar ${AVATAR[i % AVATAR.length]}`}>{initials(s.name)}</div><div><strong>{s.name}</strong><span>{[s.city, s.state].filter(Boolean).join(', ') || s.code}</span></div></div></td>
            <td>{s.plan ? <span className={`plan-tag ${s.plan.toLowerCase()}`}>{s.plan}</span> : '—'}{s.planStatus && s.planStatus !== 'ACTIVE' && <span className="muted-line">{s.planStatus.toLowerCase()}</span>}</td>
            <td>{s.students.toLocaleString('en-IN')}</td><td><span className={`status-pill ${s.status.toLowerCase()}`}><i />{s.status}</span></td></tr>)}</tbody></table>
          {!d.recentSchools.length && <div className="empty-state">No schools yet. Add your first school to get started.</div>}</div>
        {!!expiring && <div style={{ marginTop: 16, borderTop: '1px solid #eff0f4', paddingTop: 14 }}><div className="panel-heading"><div><h3>Renewals due in 30 days</h3></div><Link to="/super-admin/subscriptions" className="text-link">Manage <ArrowUpRight size={14} /></Link></div>
          <div className="list-rows">{d.expiringSoon.map(x => <div key={x.id}><span><strong>{x.school}</strong><small>{x.plan} · {money(x.amount)}</small></span><span className="warn-text">{fmtDate(x.endDate)}</span></div>)}</div></div>}
      </section>
      <section className="panel activity-panel"><div className="panel-heading"><div><h3>Recent activity</h3><p>Latest platform updates</p></div></div>
        <div className="activity-list">{d.activity.map((a, i) => { const [Icon, color] = ACTIVITY[a.type] || [CalendarDays, 'blue']; return <div className="activity-item" key={i}><div className={`activity-icon ${color}`}><Icon size={16} /></div><div className="activity-copy"><strong>{a.title}</strong><span>{a.detail}</span><small>{timeAgo(a.at)}</small></div></div> })}
          {!d.activity.length && <div className="empty-state">No activity yet.</div>}</div>
        <button className="activity-footer" onClick={() => navigate('/super-admin/subscriptions')}>View subscriptions <ArrowUpRight size={14} /></button>
      </section>
    </div>
    <div className="dashboard-footnote"><span><Clock3 size={14} /> Last updated {timeAgo(d.generatedAt)} · refreshes every minute</span><button className="secondary-button" style={{ height: 30 }} onClick={() => load()}><RefreshCw size={13} /> Refresh</button></div>
  </div>
}
