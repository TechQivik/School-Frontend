import { useState } from 'react'
import { ArrowUpRight, ArrowDownRight, School, CreditCard, IndianRupee, TrendingUp, MoreHorizontal, Plus, Download, CalendarDays, CheckCircle2, Clock3, AlertTriangle } from 'lucide-react'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar } from 'recharts'
import PageHeader from '../../../components/common/PageHeader'

const today = new Date();

const formattedDate = today.toLocaleDateString('en-IN', {
  weekday: 'long',
  day: '2-digit',
  month: 'long',
  year: 'numeric'
}).toUpperCase();

const revenue = [{month:'Jan',amount:3.2},{month:'Feb',amount:3.8},{month:'Mar',amount:3.5},{month:'Apr',amount:4.4},{month:'May',amount:4.1},{month:'Jun',amount:5.1},{month:'Jul',amount:4.8},{month:'Aug',amount:5.8},{month:'Sep',amount:5.4},{month:'Oct',amount:6.3},{month:'Nov',amount:6.8},{month:'Dec',amount:7.4}]
const schools = [
 {name:'Green Valley Public School',location:'Chennai, Tamil Nadu',plan:'Premium',students:'1,248',status:'Active',initials:'GV',color:'mint'},
 {name:'Sunrise International Academy',location:'Coimbatore, Tamil Nadu',plan:'Standard',students:'864',status:'Active',initials:'SI',color:'lavender'},
 {name:'Oakridge Matriculation School',location:'Madurai, Tamil Nadu',plan:'Basic',students:'532',status:'Pending',initials:'OM',color:'peach'},
 {name:'Horizon Higher Secondary',location:'Trichy, Tamil Nadu',plan:'Premium',students:'1,106',status:'Active',initials:'HH',color:'blue'},
]
const activities = [
 {icon:School,title:'New school registered',detail:'Oakridge Matriculation School',time:'12 min ago',color:'purple'},
 {icon:CreditCard,title:'Subscription renewed',detail:'Green Valley Public School · Premium',time:'1 hour ago',color:'green'},
 {icon:AlertTriangle,title:'Payment needs attention',detail:'Sunrise International Academy',time:'3 hours ago',color:'orange'},
 {icon:CheckCircle2,title:'School activated',detail:'Horizon Higher Secondary',time:'Yesterday',color:'blue'},
]
function StatCard({label,value,change,positive,icon:Icon,tone,caption}) {
 return <div className="stat-card"><div className="stat-top"><span>{label}</span><div className={`stat-icon ${tone}`}><Icon size={19}/></div></div><div className="stat-value">{value}</div><div className="stat-bottom"><span className={positive?'trend-up':'trend-down'}>{positive?<ArrowUpRight size={14}/>:<ArrowDownRight size={14}/>} {change}</span><span>{caption}</span></div></div>
}
export default function SuperAdminDashboard() {
 const [range,setRange] = useState('Last 12 months')
 return <div className="dashboard-page">
  <PageHeader eyebrow={formattedDate} title="Welcome Super Admin 👋" description="Here’s what’s happening across your school network today." action={<><button className="secondary-button"><Download size={16}/> Export report</button><button className="primary-button"><Plus size={17}/> Add new school</button></>}/>
  <div className="welcome-strip"><div className="welcome-icon"><TrendingUp size={20}/></div><div><strong>Your school network is growing</strong><span>You have 8 new school enquiries waiting for review.</span></div><button>Review enquiries <ArrowUpRight size={15}/></button></div>
  <div className="stats-grid">
   <StatCard label="Total schools" value="128" change="12.8%" positive icon={School} tone="violet" caption="vs. last month"/>
   <StatCard label="Active subscriptions" value="112" change="8.4%" positive icon={CreditCard} tone="green" caption="vs. last month"/>
   <StatCard label="Monthly recurring revenue" value="₹8.42L" change="14.2%" positive icon={IndianRupee} tone="orange" caption="vs. last month"/>
   <StatCard label="Total students" value="48,295" change="3.1%" positive icon={TrendingUp} tone="blue" caption="across all schools"/>
  </div>
  <div className="dashboard-grid">
   <section className="panel revenue-panel"><div className="panel-heading"><div><h3>Revenue overview</h3><p>Subscription revenue across all schools</p></div><select value={range} onChange={e=>setRange(e.target.value)}><option>Last 12 months</option><option>Last 6 months</option><option>This year</option></select></div>
    <div className="revenue-summary"><strong>₹8,42,500</strong><span className="trend-up"><ArrowUpRight size={14}/> 14.2%</span><small>Compared to previous month</small></div>
    <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={revenue} margin={{top:10,right:8,left:-18,bottom:0}}><defs><linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7167e8" stopOpacity={0.2}/><stop offset="100%" stopColor="#7167e8" stopOpacity={0.01}/></linearGradient></defs><CartesianGrid stroke="#edf0f5" vertical={false}/><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fill:'#9aa2b2',fontSize:11}}/><YAxis axisLine={false} tickLine={false} tick={{fill:'#9aa2b2',fontSize:11}} tickFormatter={v=>`₹${v}L`}/><Tooltip formatter={v=>[`₹${v}L`,'Revenue']} contentStyle={{border:'1px solid #edf0f5',borderRadius:12,fontSize:12}}/><Area type="monotone" dataKey="amount" stroke="#7167e8" strokeWidth={2.5} fill="url(#revFill)" /></AreaChart></ResponsiveContainer></div>
   </section>
   <section className="panel plan-panel"><div className="panel-heading"><div><h3>Subscription plans</h3><p>Active school distribution</p></div><button className="more-button"><MoreHorizontal size={19}/></button></div>
    <div className="plan-total"><strong>112</strong><span>Active subscriptions</span></div>
    <div className="plan-bars"><div><div className="plan-bar-label"><span><i className="dot dot-purple"/> Premium</span><strong>38 <small>schools</small></strong></div><div className="progress"><i style={{width:'34%',background:'#7167e8'}}/></div></div><div><div className="plan-bar-label"><span><i className="dot dot-blue"/> Standard</span><strong>51 <small>schools</small></strong></div><div className="progress"><i style={{width:'46%',background:'#4f9de8'}}/></div></div><div><div className="plan-bar-label"><span><i className="dot dot-orange"/> Basic</span><strong>23 <small>schools</small></strong></div><div className="progress"><i style={{width:'20%',background:'#efa65a'}}/></div></div></div>
    <div className="plan-foot"><span><CheckCircle2 size={15}/> 87.5% renewal rate</span><a href="/super-admin/plans">Manage plans</a></div>
   </section>
  </div>
  <div className="dashboard-grid lower-grid">
   <section className="panel schools-panel"><div className="panel-heading"><div><h3>Recently added schools</h3><p>Latest schools in your network</p></div><a href="/super-admin/schools" className="text-link">View all schools <ArrowUpRight size={14}/></a></div>
    <div className="table-scroll"><table className="data-table"><thead><tr><th>School</th><th>Plan</th><th>Students</th><th>Status</th><th/></tr></thead><tbody>{schools.map(s=><tr key={s.name}><td><div className="school-cell"><div className={`school-avatar ${s.color}`}>{s.initials}</div><div><strong>{s.name}</strong><span>{s.location}</span></div></div></td><td><span className={`plan-tag ${s.plan.toLowerCase()}`}>{s.plan}</span></td><td>{s.students}</td><td><span className={`status-pill ${s.status.toLowerCase()}`}><i/>{s.status}</span></td><td><button className="more-button"><MoreHorizontal size={17}/></button></td></tr>)}</tbody></table></div>
   </section>
   <section className="panel activity-panel"><div className="panel-heading"><div><h3>Recent activity</h3><p>Latest platform updates</p></div><button className="more-button"><MoreHorizontal size={19}/></button></div>
    <div className="activity-list">{activities.map((a,i)=><div className="activity-item" key={i}><div className={`activity-icon ${a.color}`}><a.icon size={16}/></div><div className="activity-copy"><strong>{a.title}</strong><span>{a.detail}</span><small>{a.time}</small></div></div>)}</div>
    <button className="activity-footer">View activity log <ArrowUpRight size={14}/></button>
   </section>
  </div>
  <div className="dashboard-footnote"><span><Clock3 size={14}/> Last updated just now</span><span>Dashboard data is sample data for UI preview.</span></div>
 </div>
}
