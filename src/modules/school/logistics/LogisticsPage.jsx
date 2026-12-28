// Transport Logistics (add-on module LOGISTICS): one page with tabs for the Transport Manager / School Admin.
// Vehicles, drivers, fuel, maintenance, expenses, special trips and cards are normal list screens (moduleConfig.js).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bot, Bus, CheckCircle2, ClipboardList, Download, Fuel, MapPin, RefreshCw, ShieldAlert, Users, Wallet, Wrench } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, Modal, OkBox, useTenant } from '../../../components/common/ui'
import { api, downloadFile } from '../../../api/client'
import { useAuth } from '../../../context/AuthContext'
import { isSchoolAdminRole } from '../../../utils/roles'

const rupee = n => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
const dt = d => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')
const tm = d => (d ? new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '')
const today = () => new Date().toLocaleDateString('en-CA')
const nice = s => String(s || '').toLowerCase().replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())
const TABS = [['overview', 'Overview'], ['alerts', 'Safety alerts'], ['incidents', 'Emergencies'], ['requests', 'Parent requests'], ['allocation', 'Student allocation'], ['duty', 'Crew attendance'],
  ['boarding', 'Boarding log'], ['ai', 'AI assistant'], ['reports', 'Reports'], ['settings', 'Settings'], ['audit', 'Audit log']]

const Kpi = ({ label, value, caption, icon: Icon, tone = 'blue', to }) => {
  const body = <div className="stat-card lg-kpi"><div className="stat-top"><span>{label}</span><div className={`stat-icon ${tone}`}><Icon size={18} /></div></div><div className="stat-value">{value}</div>{caption && <div className="stat-bottom"><span>{caption}</span></div>}</div>
  return to ? <Link to={to} style={{ textDecoration: 'none', color: 'inherit' }}>{body}</Link> : body
}
const Panel = ({ title, sub, right, children }) => <section className="panel"><div className="panel-heading"><div><h3>{title}</h3>{sub && <p>{sub}</p>}</div>{right}</div>{children}</section>
const Empty = ({ children }) => <div className="empty-state">{children}</div>
const Table = ({ cols, heads = {}, rows, render = {}, empty = 'Nothing yet.', testid }) => <div className="table-scroll"><table className="data-table" data-testid={testid}>
  <thead><tr>{cols.map(c => <th key={c}>{heads[c] || nice(c)}</th>)}</tr></thead>
  <tbody>{rows.map((r, i) => <tr key={r._id || i}>{cols.map(c => <td key={c}>{render[c] ? render[c](r) : (r[c] ?? '')}</td>)}</tr>)}</tbody></table>
  {!rows.length && <Empty>{empty}</Empty>}</div>

export default function LogisticsPage() {
  const { user } = useAuth()
  const tenant = useTenant()
  const manager = isSchoolAdminRole(user) || user?.role === 'TRANSPORT_MANAGER'
  const tabs = manager ? TABS : TABS.filter(([k]) => k === 'reports')
  const [tab, setTab] = useState(manager ? 'overview' : 'reports')
  const [err, setErr] = useState(''), [ok, setOk] = useState('')
  const timer = useRef(null)
  const flash = m => { setOk(m); setErr(''); clearTimeout(timer.current); timer.current = setTimeout(() => setOk(''), 5000) }   // one timer, so a new message is not cut short
  if (tenant && !(tenant.modules || []).includes('LOGISTICS')) return <><PageHeader title="Transport Logistics" description="Vehicles, crew, fuel, maintenance, safety alerts and AI route planning." />
    <section className="panel"><Empty>Transport Logistics is not enabled for your school. Ask the platform admin (Super Admin) to add it to your plan.</Empty></section></>
  return <div className="lg-page">
    <PageHeader title="Transport Logistics" description="Fleet, crew, trips, safety and costs in one place. Routes, stops and live buses stay in Transport." />
    <div className="lg-tabs" role="tablist" data-testid="lg-tabs">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setErr('') }}>{l}</button>)}</div>
    <OkBox msg={ok} /><ErrorBox msg={err} />
    {tab === 'overview' && <Overview setErr={setErr} flash={flash} go={setTab} />}
    {tab === 'alerts' && <Alerts setErr={setErr} flash={flash} />}
    {tab === 'incidents' && <Incidents setErr={setErr} flash={flash} />}
    {tab === 'requests' && <Requests setErr={setErr} flash={flash} />}
    {tab === 'allocation' && <Allocation setErr={setErr} flash={flash} />}
    {tab === 'duty' && <Duty setErr={setErr} flash={flash} />}
    {tab === 'boarding' && <Boarding setErr={setErr} flash={flash} />}
    {tab === 'ai' && <AiAssistant setErr={setErr} />}
    {tab === 'reports' && <Reports setErr={setErr} teacher={!manager} />}
    {tab === 'settings' && <Settings setErr={setErr} flash={flash} />}
    {tab === 'audit' && <Audit setErr={setErr} />}
  </div>
}

// ------------------------------------------------------------------------------------------- overview
function Overview({ setErr, go }) {
  const [d, setD] = useState(null)
  const load = useCallback(() => api('/school/logistics/dashboard').then(r => setD(r.data)).catch(e => setErr(e.message)), [setErr])
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t) }, [load])
  if (!d) return <div className="skeleton" style={{ height: 240 }} />
  return <>
    <div className="kpi-row lg-kpis" data-testid="lg-kpis">
      <Kpi label="Vehicles" value={d.vehicles.total} caption={`${d.vehicles.AVAILABLE} available · ${d.vehicles.ON_TRIP} on trip · ${d.vehicles.MAINTENANCE + d.vehicles.BREAKDOWN} off road`} icon={Bus} to="/school/vehicles" />
      <Kpi label="Live trips now" value={d.trips.activeNow} caption={`${d.routes.active} active routes`} icon={MapPin} tone="green" to="/school/live-buses" />
      <Kpi label="Students travelling" value={d.students.travelling} caption={d.students.seatUse != null ? `${d.students.seatUse}% of ${d.vehicles.seats} seats` : 'Add vehicles to see seat use'} icon={Users} tone="purple" />
      <Kpi label="Drivers & attendants" value={d.staff.drivers + d.staff.attendants} caption={`${d.staff.drivers} drivers · ${d.staff.attendants} attendants · ${d.staff.presentToday} present today`} icon={ClipboardList} to="/school/transport-staff" />
      <Kpi label="Cost this month" value={rupee(d.month.total)} caption={`Fuel ${rupee(d.month.fuel)} · Repairs ${rupee(d.month.maintenance)} · Other ${rupee(d.month.other)}`} icon={Wallet} tone="orange" />
      <Kpi label="Transport fees" value={rupee(d.fees.collected)} caption={`of ${rupee(d.fees.billed)} billed · ${rupee(d.fees.outstanding)} due`} icon={CheckCircle2} tone="green" />
      <Kpi label="Maintenance" value={d.maintenance.open} caption={`${d.maintenance.dueSoon} due in 7 days`} icon={Wrench} to="/school/vehicle-maintenance" />
      <Kpi label="Fuel this month" value={`${d.month.litres} L`} caption={d.month.abnormalFuel ? `⚠️ ${d.month.abnormalFuel} unusual fill(s)` : 'No unusual fills'} icon={Fuel} tone={d.month.abnormalFuel ? 'red' : 'blue'} to="/school/fuel-log" />
    </div>
    <div className="lg-grid">
      <Panel title="🆘 Open emergencies" sub="SOS, breakdowns and accidents not yet resolved" right={<button className="text-link" onClick={() => go('incidents')}>Open</button>}>
        {d.incidents.length ? <div className="list-rows">{d.incidents.map(i => <div key={i._id} className={`lg-row sev-${i.severity}`}><strong>{nice(i.type)}</strong><span>{i.reporterName} · {tm(i.at)} · {nice(i.status)}</span><small>{i.description}</small></div>)}</div> : <Empty>No open emergencies 👍</Empty>}
      </Panel>
      <Panel title="Safety alerts" sub="Over-speed, route deviation, expiry, fuel" right={<button className="text-link" onClick={() => go('alerts')}>All alerts</button>}>
        {d.alerts.length ? <div className="list-rows">{d.alerts.map(a => <div key={a._id} className="lg-row"><strong>{nice(a.type)}</strong><span>{a.message}</span><small>{dt(a.at)} {tm(a.at)}</small></div>)}</div> : <Empty>No new alerts.</Empty>}
      </Panel>
      <Panel title="Documents expiring (30 days)" sub={`${d.expiringCount} item(s) – insurance, permit, fitness, pollution, licences`}>
        {d.expiring.length ? <div className="list-rows">{d.expiring.map((x, i) => <div key={i} className={`lg-row ${x.expired ? 'sev-CRITICAL' : 'sev-MEDIUM'}`}><strong>{x.what.replace(/_/g, ' ')}</strong><span>{x.expired ? 'Expired' : 'Expires'} {dt(x.expiresOn)}</span></div>)}</div> : <Empty>Nothing expiring soon.</Empty>}
      </Panel>
      <Panel title="Live trips" sub="Updated every 30 seconds" right={<Link className="text-link" to="/school/live-buses">Live map</Link>}>
        {d.trips.live.length ? <div className="list-rows">{d.trips.live.map(t => <div key={t._id} className="lg-row"><strong>{t.route}</strong><span>{t.direction === 'TO_SCHOOL' ? 'Morning pickup' : 'Afternoon drop'} · started {tm(t.startedAt)}</span><small>{t.last ? `Last GPS ${tm(t.last.at)}${t.last.speed != null ? ` · ${Math.round(t.last.speed * 3.6)} km/h` : ''}` : 'Waiting for GPS'}</small></div>)}</div> : <Empty>No bus is on a trip right now.</Empty>}
      </Panel>
    </div>
    <Panel title="Needs attention" sub="Quick checks">
      <div className="lg-chips">
        {d.pendingRequests > 0 && <button className="lg-chip warn" onClick={() => go('requests')}>{d.pendingRequests} parent request(s) waiting</button>}
        {d.routes.withoutVehicle > 0 && <Link className="lg-chip warn" to="/school/transport">{d.routes.withoutVehicle} route(s) without a vehicle</Link>}
        {d.routes.withoutDriver > 0 && <Link className="lg-chip warn" to="/school/transport">{d.routes.withoutDriver} route(s) without a driver login</Link>}
        {d.staff.absentToday > 0 && <button className="lg-chip warn" onClick={() => go('duty')}>{d.staff.absentToday} crew absent today</button>}
        {d.vehicles.BREAKDOWN > 0 && <Link className="lg-chip danger" to="/school/vehicles">{d.vehicles.BREAKDOWN} vehicle(s) broken down</Link>}
        <button className="lg-chip" onClick={() => go('ai')}><Bot size={14} /> Ask the AI logistics assistant</button>
      </div>
    </Panel>
  </>
}

// ------------------------------------------------------------------------------------------- alerts
function Alerts({ setErr, flash }) {
  const [rows, setRows] = useState([]), [open, setOpen] = useState(true), [type, setType] = useState('')
  const load = useCallback(() => api(`/school/logistics/alerts?${open ? 'open=1&' : ''}${type ? `type=${type}` : ''}`).then(r => setRows(r.data.items)).catch(e => setErr(e.message)), [open, type, setErr])
  useEffect(() => { load() }, [load])
  const ack = async a => { try { await api(`/school/logistics/alerts/${a._id}/ack`, { method: 'PATCH' }); flash('Alert acknowledged.'); load() } catch (e) { setErr(e.message) } }
  return <Panel title="Safety alerts" sub="From live GPS (over-speed, off-route, left campus), documents, services and fuel" right={<div className="lg-inline">
    <select className="plain-input" value={type} onChange={e => setType(e.target.value)}><option value="">All types</option>{['OVERSPEED', 'ROUTE_DEVIATION', 'GEOFENCE', 'DOC_EXPIRY', 'SERVICE_DUE', 'FUEL_ABNORMAL'].map(t => <option key={t} value={t}>{nice(t)}</option>)}</select>
    <label className="lg-check"><input type="checkbox" checked={open} onChange={e => setOpen(e.target.checked)} /> Only new</label></div>}>
    <Table testid="lg-alerts" cols={['at', 'type', 'message', 'action']} heads={{ at: 'When' }} rows={rows} empty="No alerts."
      render={{ at: a => `${dt(a.at)} ${tm(a.at)}`, type: a => nice(a.type), action: a => a.acknowledged ? <span className="muted-line">Seen</span> : <button className="secondary-button lg-sm" onClick={() => ack(a)}>Acknowledge</button> }} />
  </Panel>
}

// ------------------------------------------------------------------------------------------- incidents
function Incidents({ setErr, flash }) {
  const [rows, setRows] = useState([]), [status, setStatus] = useState(''), [act, setAct] = useState(null), [vehicles, setVehicles] = useState([]), [report, setReport] = useState(null), [routes, setRoutes] = useState([]), [busy, setBusy] = useState(false)
  const load = useCallback(() => api(`/school/logistics/incidents${status ? `?status=${status}` : ''}`).then(r => setRows(r.data.items)).catch(e => setErr(e.message)), [status, setErr])
  useEffect(() => { load() }, [load])
  useEffect(() => { api('/school/logistics/vehicles?limit=100').then(r => setVehicles(r.data.items)).catch(() => {}); api('/school/transport-routes?limit=100').then(r => setRoutes(r.data.items)).catch(() => {}) }, [])
  const run = async (e) => {
    e.preventDefault(); setBusy(true)
    try { await api(`/school/logistics/incidents/${act.item._id}`, { method: 'PATCH', body: { action: act.action, note: act.note, vehicleId: act.vehicleId, vehicleBackInService: act.back } }); flash('Updated.'); setAct(null); load() } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const send = async e => { e.preventDefault(); setBusy(true); try { const r = await api('/school/logistics/incidents', { method: 'POST', body: report }); flash(r.message); setReport(null); load() } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  return <>
    <Panel title="Emergencies & incidents" sub="SOS from the driver, attendant or parent app; breakdowns, accidents, delays" right={<div className="lg-inline">
      <select className="plain-input" value={status} onChange={e => setStatus(e.target.value)}><option value="">All</option><option value="OPEN">Open</option><option value="ACKNOWLEDGED">Acknowledged</option><option value="RESOLVED">Resolved</option></select>
      <button className="primary-button" onClick={() => setReport({ type: 'BREAKDOWN', routeId: '', description: '' })}><ShieldAlert size={16} /> Report</button></div>}>
      <Table testid="lg-incidents" cols={['when', 'type', 'route', 'reporter', 'description', 'status', 'actions']} rows={rows} empty="No incidents. 👍"
        render={{ when: i => `${dt(i.createdAt)} ${tm(i.createdAt)}`, type: i => <span className={`lg-badge sev-${i.severity}`}>{nice(i.type)}</span>, route: i => <>{i.route || '—'}{i.replacementVehicle && <div className="muted-line">Replaced by {i.replacementVehicle}</div>}</>,
          reporter: i => `${i.reporterName || ''} (${nice(i.reporterRole)})`, status: i => <>{nice(i.status)}{i.parentsNotified && <div className="muted-line">Parents told</div>}{i.lat != null && <div><a className="text-link" href={`https://maps.google.com/?q=${i.lat},${i.lng}`} target="_blank" rel="noreferrer">Map</a></div>}</>,
          actions: i => i.status === 'RESOLVED' ? <span className="muted-line">Resolved {dt(i.resolvedAt)}</span> : <div className="lg-actions">
            {i.status === 'OPEN' && <button className="secondary-button lg-sm" onClick={() => setAct({ item: i, action: 'ACKNOWLEDGE', note: '' })}>Acknowledge</button>}
            <button className="secondary-button lg-sm" onClick={() => setAct({ item: i, action: 'NOTIFY_PARENTS', note: '' })}>Tell parents</button>
            <button className="secondary-button lg-sm" onClick={() => setAct({ item: i, action: 'REPLACE_VEHICLE', note: '', vehicleId: '' })}>Replace vehicle</button>
            <button className="secondary-button lg-sm" onClick={() => setAct({ item: i, action: 'NOTE', note: '' })}>Add note</button>
            <button className="primary-button lg-sm" onClick={() => setAct({ item: i, action: 'RESOLVE', note: '', back: i.type === 'BREAKDOWN' })}>Resolve</button></div> }} />
    </Panel>
    {act && <Modal title={{ ACKNOWLEDGE: 'Acknowledge', NOTIFY_PARENTS: 'Message the parents of this route', REPLACE_VEHICLE: 'Send a replacement vehicle', NOTE: 'Add a note', RESOLVE: 'Resolve' }[act.action]} onClose={() => setAct(null)}><form onSubmit={run}>
      {act.action === 'REPLACE_VEHICLE' && <label className="field-label">Replacement vehicle<select className="plain-input" required value={act.vehicleId} onChange={e => setAct({ ...act, vehicleId: e.target.value })}><option value="">Choose</option>
        {vehicles.filter(v => !['MAINTENANCE', 'BREAKDOWN', 'INACTIVE'].includes(v.status)).map(v => <option key={v._id} value={v._id}>{v.regNo} · {v.capacity} seats{v.routes ? ` · ${v.routes}` : ' · free'}</option>)}</select></label>}
      <label className="field-label">{act.action === 'NOTIFY_PARENTS' ? 'Message' : 'Note'}<textarea className="plain-input" rows={3} required={['NOTE'].includes(act.action)} value={act.note} onChange={e => setAct({ ...act, note: e.target.value })} placeholder={act.action === 'NOTIFY_PARENTS' ? 'e.g. The bus will reach your stop 20 minutes late today.' : ''} /></label>
      {act.action === 'RESOLVE' && act.item.type === 'BREAKDOWN' && <label className="lg-check"><input type="checkbox" checked={!!act.back} onChange={e => setAct({ ...act, back: e.target.checked })} /> Broken vehicle is repaired and back in service</label>}
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setAct(null)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div></form></Modal>}
    {report && <Modal title="Report an incident" onClose={() => setReport(null)}><form onSubmit={send}>
      <label className="field-label">Type<select className="plain-input" value={report.type} onChange={e => setReport({ ...report, type: e.target.value })}>{['BREAKDOWN', 'ACCIDENT', 'MEDICAL', 'DELAY', 'MISCONDUCT', 'OTHER', 'SOS'].map(t => <option key={t} value={t}>{nice(t)}</option>)}</select></label>
      <label className="field-label">Route<select className="plain-input" value={report.routeId} onChange={e => setReport({ ...report, routeId: e.target.value })}><option value="">—</option>{routes.map(r => <option key={r._id} value={r._id}>{r.name}{r.vehicleNo ? ` · ${r.vehicleNo}` : ''}</option>)}</select></label>
      <label className="field-label">What happened<textarea className="plain-input" rows={3} value={report.description} onChange={e => setReport({ ...report, description: e.target.value })} /></label>
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setReport(null)}>Cancel</button><button className="primary-button" disabled={busy}>Report</button></div></form></Modal>}
  </>
}

// ------------------------------------------------------------------------------------------- parent requests
function Requests({ setErr, flash }) {
  const [rows, setRows] = useState([]), [status, setStatus] = useState('PENDING'), [dec, setDec] = useState(null)
  const load = useCallback(() => api(`/school/logistics/requests${status ? `?status=${status}` : ''}`).then(r => setRows(r.data.items)).catch(e => setErr(e.message)), [status, setErr])
  useEffect(() => { load() }, [load])
  const decide = async e => { e.preventDefault(); try { const r = await api(`/school/logistics/requests/${dec.item._id}/decision`, { method: 'PATCH', body: { decision: dec.decision, note: dec.note } }); flash(r.message); setDec(null); load() } catch (x) { setErr(x.message) } }
  return <Panel title="Parent transport requests" sub="New bus service, change of stop / route, stop service, temporary pickup" right={<select className="plain-input" value={status} onChange={e => setStatus(e.target.value)}><option value="PENDING">Waiting</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="">All</option></select>}>
    <Table testid="lg-requests" cols={['createdAt', 'studentName', 'type', 'details', 'requesterName', 'status', 'actions']} heads={{ createdAt: 'Date', studentName: 'Student', requesterName: 'By' }} rows={rows} empty="No requests."
      render={{ createdAt: r => dt(r.createdAt), type: r => nice(r.type), details: r => [r.routeName, r.pickupStop && `pickup ${r.pickupStop}`, r.dropStop && `drop ${r.dropStop}`, r.fromDate && `${dt(r.fromDate)} – ${dt(r.toDate)}`, r.reason].filter(Boolean).join(' · '),
        status: r => <>{nice(r.status)}{r.decisionNote && <div className="muted-line">{r.decisionNote}</div>}</>,
        actions: r => r.status === 'PENDING' ? <div className="lg-actions"><button className="primary-button lg-sm" onClick={() => setDec({ item: r, decision: 'APPROVED', note: '' })}>Approve</button><button className="secondary-button lg-sm" onClick={() => setDec({ item: r, decision: 'REJECTED', note: '' })}>Reject</button></div> : null }} />
    {dec && <Modal title={dec.decision === 'APPROVED' ? `Approve – ${dec.item.studentName}` : `Reject – ${dec.item.studentName}`} onClose={() => setDec(null)}><form onSubmit={decide}>
      {dec.decision === 'APPROVED' && dec.item.type !== 'TEMPORARY' && <p className="muted-line">The student's bus route / stop is changed straight away and the parent is told.</p>}
      <label className="field-label">{dec.decision === 'REJECTED' ? 'Reason (sent to the parent) *' : 'Note to the parent'}<input className="plain-input" required={dec.decision === 'REJECTED'} value={dec.note} onChange={e => setDec({ ...dec, note: e.target.value })} /></label>
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDec(null)}>Cancel</button><button className="primary-button">{dec.decision === 'APPROVED' ? 'Approve' : 'Reject'}</button></div></form></Modal>}
  </Panel>
}

// ------------------------------------------------------------------------------------------- allocation
function Allocation({ setErr, flash }) {
  const [routes, setRoutes] = useState([]), [route, setRoute] = useState(''), [q, setQ] = useState(''), [rows, setRows] = useState([]), [edit, setEdit] = useState({}), [vehicles, setVehicles] = useState([])
  useEffect(() => { api('/school/transport-routes?limit=100').then(r => setRoutes(r.data.items)).catch(e => setErr(e.message)); api('/school/logistics/vehicles?limit=100').then(r => setVehicles(r.data.items)).catch(() => {}) }, [setErr])
  const load = useCallback(() => api(`/school/logistics/allocations?routeId=${route}${q ? `&q=${encodeURIComponent(q)}` : ''}`).then(r => { setRows(r.data.items); setEdit({}) }).catch(e => setErr(e.message)), [route, q, setErr])
  useEffect(() => { load() }, [load])
  const routeOf = id => routes.find(r => String(r._id) === String(id))
  const seats = useMemo(() => Object.fromEntries(routes.map(r => [r._id, vehicles.find(v => String(v._id) === String(r.vehicleId))?.capacity])), [routes, vehicles])
  const save = async (s, allowOver = false) => {
    const e = edit[s._id] || {}
    try { await api(`/school/logistics/allocations/${s._id}`, { method: 'PATCH', body: { transportRouteId: e.transportRouteId ?? s.transportRouteId ?? '', transportStop: e.transportStop ?? s.transportStop, transportDropStop: e.transportDropStop ?? s.transportDropStop ?? '', allowOverCapacity: allowOver } }); flash(`${s.name}: saved.`); load() }
    catch (x) { if (/full/.test(x.message) && window.confirm(`${x.message}\n\nAllocate anyway?`)) return save(s, true); setErr(x.message) }
  }
  return <Panel title="Student transport allocation" sub="Route, pickup and drop stop of each student (changes are kept in the student's transport history)" right={<div className="lg-inline">
    <select className="plain-input" value={route} onChange={e => setRoute(e.target.value)} data-testid="alloc-route"><option value="">All students on a bus</option><option value="none">Not on any bus</option>{routes.map(r => <option key={r._id} value={r._id}>{r.name}{seats[r._id] ? ` (${seats[r._id]} seats)` : ''}</option>)}</select>
    <input className="plain-input" placeholder="Search name / adm. no" value={q} onChange={e => setQ(e.target.value)} /></div>}>
    <div className="table-scroll"><table className="data-table" data-testid="alloc-table"><thead><tr><th>Student</th><th>Route</th><th>Pickup stop</th><th>Drop stop</th><th>Status</th><th /></tr></thead><tbody>
      {rows.map(s => { const e = edit[s._id] || {}, rid = e.transportRouteId ?? s.transportRouteId ?? '', stops = routeOf(rid)?.stops || []
        const set = (k, v) => setEdit(x => ({ ...x, [s._id]: { ...x[s._id], [k]: v, ...(k === 'transportRouteId' ? { transportStop: '', transportDropStop: '' } : {}) } }))
        return <tr key={s._id}><td><strong>{s.name}</strong><div className="muted-line">{s.admissionNo}</div></td>
          <td><select className="plain-input" value={rid || ''} onChange={x => set('transportRouteId', x.target.value)}><option value="">No bus</option>{routes.map(r => <option key={r._id} value={r._id}>{r.name}</option>)}</select></td>
          <td><select className="plain-input" value={e.transportStop ?? s.transportStop ?? ''} disabled={!rid} onChange={x => set('transportStop', x.target.value)}><option value="">Choose</option>{stops.map(t => <option key={t}>{t}</option>)}</select></td>
          <td><select className="plain-input" value={e.transportDropStop ?? s.transportDropStop ?? ''} disabled={!rid} onChange={x => set('transportDropStop', x.target.value)}><option value="">Same as pickup</option>{stops.map(t => <option key={t}>{t}</option>)}</select></td>
          <td>{s.transportStatus === 'SUSPENDED' ? 'Suspended' : 'Active'}</td>
          <td>{edit[s._id] && <button className="primary-button lg-sm" onClick={() => save(s)}>Save</button>}</td></tr> })}
    </tbody></table>{!rows.length && <Empty>No students here.</Empty>}</div>
  </Panel>
}

// ------------------------------------------------------------------------------------------- crew attendance
function Duty({ setErr, flash }) {
  const [date, setDate] = useState(today()), [rows, setRows] = useState([]), [busy, setBusy] = useState(false)
  const load = useCallback(() => api(`/school/logistics/duty?date=${date}`).then(r => setRows(r.data.items)).catch(e => setErr(e.message)), [date, setErr])
  useEffect(() => { load() }, [load])
  const set = (id, k, v) => setRows(rs => rs.map(r => r._id === id ? { ...r, [k]: v } : r))
  const save = async () => { setBusy(true); try { const r = await api('/school/logistics/duty', { method: 'PUT', body: { date, entries: rows.filter(r => r.status).map(r => ({ staffId: r._id, status: r.status, inTime: r.inTime, outTime: r.outTime, note: r.note })) } }); flash(r.message) } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  return <Panel title="Driver & attendant attendance" sub="Mark duty for the day" right={<div className="lg-inline"><input className="plain-input" type="date" max={today()} value={date} onChange={e => setDate(e.target.value)} />
    <button className="secondary-button" onClick={() => setRows(rs => rs.map(r => ({ ...r, status: r.status || 'PRESENT' })))}>All present</button><button className="primary-button" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></div>}>
    <div className="table-scroll"><table className="data-table" data-testid="duty-table"><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>In</th><th>Out</th><th>Note</th></tr></thead><tbody>
      {rows.map(r => <tr key={r._id}><td><strong>{r.name}</strong><div className="muted-line">{r.phone}</div></td><td>{r.kind === 'DRIVER' ? 'Driver' : 'Attendant'}</td>
        <td><select className="plain-input" value={r.status} onChange={e => set(r._id, 'status', e.target.value)}><option value="">—</option><option value="PRESENT">Present</option><option value="HALF_DAY">Half day</option><option value="ABSENT">Absent</option><option value="LEAVE">Leave</option></select></td>
        <td><input className="plain-input" type="time" value={r.inTime} onChange={e => set(r._id, 'inTime', e.target.value)} /></td><td><input className="plain-input" type="time" value={r.outTime} onChange={e => set(r._id, 'outTime', e.target.value)} /></td>
        <td><input className="plain-input" value={r.note} onChange={e => set(r._id, 'note', e.target.value)} /></td></tr>)}
    </tbody></table>{!rows.length && <Empty>No drivers or attendants yet. Add them in <Link to="/school/transport-staff">Drivers & attendants</Link>.</Empty>}</div>
  </Panel>
}

// ------------------------------------------------------------------------------------------- boarding
function Boarding({ setErr, flash }) {
  const [date, setDate] = useState(today()), [rows, setRows] = useState([]), [scan, setScan] = useState({ method: 'QR', code: '' })
  const load = useCallback(() => api(`/school/logistics/boarding?date=${date}`).then(r => setRows(r.data.items)).catch(e => setErr(e.message)), [date, setErr])
  useEffect(() => { load() }, [load])
  const tryScan = async e => { e.preventDefault(); try { const r = await api('/school/logistics/boarding/scan', { method: 'POST', body: scan }); flash(r.message); setScan(s => ({ ...s, code: '' })); load() } catch (x) { setErr(x.message); load() } }
  return <>
    <Panel title="Boarding log" sub="Every QR / RFID / NFC scan on the buses. Parents get a push when their child boards or is dropped." right={<input className="plain-input" type="date" value={date} max={today()} onChange={e => setDate(e.target.value)} />}>
      <Table testid="boarding-table" cols={['at', 'route', 'studentName', 'method', 'action', 'result']} heads={{ at: 'Time', studentName: 'Student' }} rows={rows} empty="No scans on this day."
        render={{ at: r => tm(r.at), action: r => nice(r.action), result: r => <span className={`lg-badge ${r.result === 'OK' ? 'ok' : r.result === 'ALREADY' ? '' : 'sev-HIGH'}`}>{nice(r.result)}</span> }} />
    </Panel>
    <Panel title="Manual boarding" sub="For a running trip of a route (card number or the ID-card QR text)">
      <form className="lg-inline" onSubmit={tryScan}><select className="plain-input" value={scan.method} onChange={e => setScan({ ...scan, method: e.target.value })}><option>QR</option><option>RFID</option><option>NFC</option></select>
        <input className="plain-input" style={{ minWidth: 260 }} required placeholder="Card number / QR text" value={scan.code} onChange={e => setScan({ ...scan, code: e.target.value })} /><button className="primary-button">Mark boarded</button></form>
      <p className="muted-line" style={{ marginTop: 8 }}>Register RFID / NFC cards in <Link to="/school/boarding-cards">Boarding cards</Link>. Hardware readers and GPS trackers are set up in Settings.</p>
    </Panel>
  </>
}

// ------------------------------------------------------------------------------------------- AI assistant
function AiAssistant({ setErr }) {
  const [d, setD] = useState(null), [q, setQ] = useState(''), [ans, setAns] = useState(null), [busy, setBusy] = useState(false)
  const load = useCallback(() => api('/school/logistics/ai/insights').then(r => setD(r.data)).catch(e => setErr(e.message)), [setErr])
  useEffect(() => { load() }, [load])
  const ask = async e => { e.preventDefault(); setBusy(true); setAns(null); try { const r = await api('/school/logistics/ai/ask', { method: 'POST', body: { question: q } }); setAns(r.data) } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  if (!d) return <div className="skeleton" style={{ height: 240 }} />
  return <>
    <Panel title="🤖 Ask Qivi about your transport" sub="Answers use your routes, trips, fuel, services and costs">
      <form className="lg-inline" onSubmit={ask}><input className="plain-input" style={{ flex: 1, minWidth: 260 }} value={q} onChange={e => setQ(e.target.value)} placeholder="e.g. Which bus costs the most per km? How can I save fuel?" required />
        <button className="primary-button" disabled={busy}><Bot size={16} /> {busy ? 'Thinking…' : 'Ask'}</button></form>
      {ans && <div className="lg-answer" data-testid="ai-answer">{ans.answer ? ans.answer.split('\n').map((l, i) => <p key={i}>{l}</p>) : <p className="muted-line">{ans.aiError}</p>}</div>}
    </Panel>
    <Panel title="Recommendations" sub={`Worked out from your data · ${dt(d.generatedAt)}`} right={<button className="secondary-button lg-sm" onClick={load}><RefreshCw size={14} /> Refresh</button>}>
      {d.recommendations.length ? <ul className="lg-recs" data-testid="ai-recs">{d.recommendations.map((r, i) => <li key={i}>{r}</li>)}</ul> : <Empty>No suggestions yet – add vehicles, pin stops on the map and record fuel and services.</Empty>}
    </Panel>
    <div className="lg-grid">
      <Panel title="Route optimisation" sub="Shortest stop order (stops pinned on the map)"><Table testid="ai-routes" cols={['route', 'currentKm', 'optimisedKm', 'savingKm', 'suggestedOrder']} heads={{ currentKm: 'Now (km)', optimisedKm: 'Best (km)', savingKm: 'Saving' }} rows={d.routeOptimisation}
        render={{ suggestedOrder: r => r.note || (r.savingKm > 0 ? r.suggestedOrder.join(' → ') : 'Already the best order'), savingKm: r => r.savingKm ? `${r.savingKm} km` : '—' }} /></Panel>
      <Panel title="Trip time & ETA" sub="Traffic pattern from past trips"><Table cols={['route', 'trip', 'typicalMin', 'recentMin', 'predictedNextMin', 'slowestDay']} heads={{ typicalMin: 'Usual', recentMin: 'Recent', predictedNextMin: 'Next (predicted)' }} rows={d.eta} empty="Needs a few completed trips."
        render={{ typicalMin: r => `${r.typicalMin} min`, recentMin: r => `${r.recentMin} min`, predictedNextMin: r => `${r.predictedNextMin} min`, slowestDay: r => r.slowestDay ? `${r.slowestDay.day} (${r.slowestDay.minutes} min)` : '—' }} /></Panel>
      <Panel title="Fuel efficiency"><Table cols={['vehicle', 'avgKmpl', 'expectedKmpl', 'costPerKm', 'abnormalFills']} heads={{ avgKmpl: 'Avg km/l', expectedKmpl: 'Expected', costPerKm: '₹ / km', abnormalFills: 'Unusual fills' }} rows={d.fuelEfficiency} empty="Record fuel fills to see mileage." /></Panel>
      <Panel title="Vehicle utilisation"><Table cols={['vehicle', 'capacity', 'students', 'seatUsePct', 'routes']} heads={{ seatUsePct: 'Seat use' }} rows={d.utilisation} render={{ seatUsePct: r => `${r.seatUsePct}%`, routes: r => r.routes.join(', ') || 'Standby' }} /></Panel>
      <Panel title="Maintenance prediction"><Table cols={['vehicle', 'lastService', 'kmPerDay', 'predictedDue', 'breakdowns90d']} heads={{ kmPerDay: 'km / day', predictedDue: 'Next service (predicted)', breakdowns90d: 'Breakdowns (90 d)' }} rows={d.maintenance} render={{ predictedDue: r => r.predictedDue ? `${r.predictedDue}${r.inDays != null && r.inDays <= 14 ? ' ⚠️' : ''}` : r.note }} /></Panel>
      <Panel title="Cost analysis (90 days)"><div className="lg-cost" data-testid="ai-cost"><div><span>Fuel</span><b>{rupee(d.cost.fuel)}</b></div><div><span>Maintenance</span><b>{rupee(d.cost.maintenance)}</b></div><div><span>Other</span><b>{rupee(d.cost.other)}</b></div><div><span>Total</span><b>{rupee(d.cost.total)}</b></div>
        <div><span>Per student / month</span><b>{d.cost.perStudentPerMonth != null ? rupee(d.cost.perStudentPerMonth) : '—'}</b></div><div><span>Fees billed / collected</span><b>{rupee(d.cost.feesBilled)} / {rupee(d.cost.feesCollected)}</b></div></div></Panel>
    </div>
  </>
}

// ------------------------------------------------------------------------------------------- reports
function Reports({ setErr, teacher }) {
  const [list, setList] = useState([]), [kind, setKind] = useState(teacher ? 'students' : 'route-students'), [from, setFrom] = useState(new Date(Date.now() - 30 * 864e5).toLocaleDateString('en-CA')), [to, setTo] = useState(today())
  const [routes, setRoutes] = useState([]), [routeId, setRouteId] = useState(''), [data, setData] = useState(null)
  useEffect(() => { api('/school/logistics/reports').then(r => setList(teacher ? r.data.items.filter(x => ['students', 'route-students'].includes(x.key)) : r.data.items)).catch(e => setErr(e.message)); api('/school/transport-routes?limit=100').then(r => setRoutes(r.data.items)).catch(() => {}) }, [setErr, teacher])
  const qs = `from=${from}&to=${to}${routeId ? `&routeId=${routeId}` : ''}`
  useEffect(() => { setData(null); api(`/school/logistics/reports/${kind}?${qs}`).then(r => setData(r.data)).catch(e => setErr(e.message)) }, [kind, qs, setErr])
  const totals = data?.totals ? Object.entries(data.totals).filter(([, v]) => typeof v === 'number') : []
  return <Panel title={data?.title || 'Reports'} sub={data ? `${data.rows.length} row(s)` : 'Loading…'} right={<div className="lg-inline">
    <select className="plain-input" value={kind} onChange={e => setKind(e.target.value)} data-testid="report-kind">{list.map(r => <option key={r.key} value={r.key}>{r.title}</option>)}</select>
    {!['students', 'route-students'].includes(kind) ? <><input className="plain-input" type="date" value={from} onChange={e => setFrom(e.target.value)} /><input className="plain-input" type="date" value={to} onChange={e => setTo(e.target.value)} /></> : null}
    <select className="plain-input" value={routeId} onChange={e => setRouteId(e.target.value)}><option value="">All routes</option>{routes.map(r => <option key={r._id} value={r._id}>{r.name}</option>)}</select>
    <button className="secondary-button" onClick={() => downloadFile(`/school/logistics/reports/${kind}?${qs}&format=csv`, `transport-${kind}.csv`).catch(e => setErr(e.message))}><Download size={15} /> Excel (CSV)</button></div>}>
    {totals.length > 0 && <div className="lg-chips" style={{ marginBottom: 10 }}>{totals.map(([k, v]) => <span key={k} className="lg-chip">{nice(k)}: <b>{['litres'].includes(k) ? `${v} L` : rupee(v)}</b></span>)}</div>}
    {data ? <Table testid="report-table" cols={data.columns} rows={data.rows} empty="No data for this period." render={Object.fromEntries(['amount', 'paid', 'balance', 'cost'].map(k => [k, r => rupee(r[k])]))} /> : <div className="skeleton" style={{ height: 160 }} />}
  </Panel>
}

// ------------------------------------------------------------------------------------------- settings
function Settings({ setErr, flash }) {
  const [s, setS] = useState(null), [key, setKey] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => { api('/school/logistics/settings').then(r => setS(r.data.settings)).catch(e => setErr(e.message)) }, [setErr])
  const save = async (extra = {}) => {
    setBusy(true)
    try { const r = await api('/school/logistics/settings', { method: 'PUT', body: { speedLimitKmh: s.speedLimitKmh, deviationMeters: s.deviationMeters, expiryAlertDays: s.expiryAlertDays, serviceAlertDays: s.serviceAlertDays, fuelAlertPct: s.fuelAlertPct, boarding: s.boarding, gpsSource: s.gpsSource,
      autoNotifyParentsOnBreakdown: s.autoNotifyParentsOnBreakdown, transportDeskPhone: s.transportDeskPhone, emergencyContacts: s.emergencyContacts, ...extra } })
      if (r.data?.deviceKey) { setKey(r.data.deviceKey); setS(x => ({ ...x, hasDeviceKey: true })) }
      flash(r.message) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  if (!s) return <div className="skeleton" style={{ height: 240 }} />
  const num = (k, l, unit) => <label className="field-label">{l}<div className="lg-inline"><input className="plain-input" type="number" value={s[k]} onChange={e => setS({ ...s, [k]: e.target.value })} style={{ maxWidth: 130 }} /><span className="muted-line">{unit}</span></div></label>
  const contacts = s.emergencyContacts || []
  const setC = (i, k, v) => setS({ ...s, emergencyContacts: contacts.map((c, j) => j === i ? { ...c, [k]: v } : c) })
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/api\/v1\/?$/, '')
  return <div className="lg-grid">
    <Panel title="Safety & alerts">
      <div className="lg-form" data-testid="lg-settings">{num('speedLimitKmh', 'Speed limit', 'km/h')}{num('deviationMeters', 'Route deviation alert after', 'metres off the route')}{num('expiryAlertDays', 'Document expiry alert', 'days before')}{num('serviceAlertDays', 'Service reminder', 'days before')}{num('fuelAlertPct', 'Unusual fuel use when mileage drops by', '%')}
        <label className="lg-check"><input type="checkbox" checked={!!s.autoNotifyParentsOnBreakdown} onChange={e => setS({ ...s, autoNotifyParentsOnBreakdown: e.target.checked })} /> Tell the route's parents automatically on a breakdown / accident</label></div>
    </Panel>
    <Panel title="Boarding & GPS">
      <div className="lg-form">
        <div className="field-label">Students board with<div className="lg-inline">{['qr', 'rfid', 'nfc'].map(m => <label key={m} className="lg-check"><input type="checkbox" checked={!!s.boarding?.[m]} onChange={e => setS({ ...s, boarding: { ...s.boarding, [m]: e.target.checked } })} /> {m.toUpperCase()}{m === 'qr' ? ' (ID card QR, phone camera)' : m === 'rfid' ? ' card' : ' card / tag'}</label>)}</div></div>
        <label className="field-label">Live location from<select className="plain-input" value={s.gpsSource} onChange={e => setS({ ...s, gpsSource: e.target.value })}><option value="PHONE">Driver's phone (app)</option><option value="DEVICE">GPS tracker in the bus</option><option value="BOTH">Both</option></select></label>
        <div className="field-label">Hardware device key (GPS trackers, RFID / NFC readers)<div className="lg-inline"><span className="muted-line">{s.hasDeviceKey ? `Key set (…${s.deviceKeyHint || ''})` : 'No key yet'}</span><button type="button" className="secondary-button lg-sm" disabled={busy} onClick={() => save({ newDeviceKey: true })}>{s.hasDeviceKey ? 'Create a new key' : 'Create key'}</button></div>
          {key && <div className="lg-key" data-testid="device-key">Copy now – shown only once: <code>{key}</code></div>}
          <small className="muted-line">Devices send: header <code>X-Device-Key</code> to<br /><code>{base}{s.deviceUrls?.gps}</code> (GPS) and <code>{base}{s.deviceUrls?.rfid}</code> (card reader).<br />Save each tracker / reader id on its vehicle.</small></div>
      </div>
    </Panel>
    <Panel title="Emergency contacts (shown in the parent, driver and attendant apps)">
      <div className="lg-form">
        <label className="field-label">Transport desk phone<input className="plain-input" value={s.transportDeskPhone || ''} onChange={e => setS({ ...s, transportDeskPhone: e.target.value })} /></label>
        {contacts.map((c, i) => <div key={i} className="lg-inline"><input className="plain-input" placeholder="Name" value={c.name} onChange={e => setC(i, 'name', e.target.value)} /><input className="plain-input" placeholder="Role" value={c.role} onChange={e => setC(i, 'role', e.target.value)} /><input className="plain-input" placeholder="Phone" value={c.phone} onChange={e => setC(i, 'phone', e.target.value)} /><button type="button" className="secondary-button lg-sm" onClick={() => setS({ ...s, emergencyContacts: contacts.filter((_, j) => j !== i) })}>Remove</button></div>)}
        <button type="button" className="secondary-button lg-sm" style={{ justifySelf: 'start' }} onClick={() => setS({ ...s, emergencyContacts: [...contacts, { name: '', role: '', phone: '' }] })}>+ Add contact</button>
      </div>
    </Panel>
    <div style={{ gridColumn: '1 / -1' }}><button className="primary-button" disabled={busy} onClick={() => save()} data-testid="save-settings">{busy ? 'Saving…' : 'Save settings'}</button></div>
  </div>
}

// ------------------------------------------------------------------------------------------- audit
function Audit({ setErr }) {
  const [rows, setRows] = useState([])
  useEffect(() => { api('/school/logistics/audit').then(r => setRows(r.data.items)).catch(e => setErr(e.message)) }, [setErr])
  return <Panel title="Audit log" sub="Who changed what in Transport Logistics (last 200)">
    <Table testid="audit-table" cols={['at', 'userName', 'role', 'action', 'entity', 'summary']} heads={{ at: 'When', userName: 'By' }} rows={rows} render={{ at: a => `${dt(a.at)} ${tm(a.at)}`, role: a => nice(a.role), action: a => nice(a.action) }} />
  </Panel>
}
