import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, Modal, OkBox, RowButtons, fmtDate, money } from '../../../components/common/ui'
import { api } from '../../../api/client'
import OnlinePlanPayments from './OnlinePlanPayments'

const iso = v => new Date(v).toISOString().slice(0, 10)
const small = { height: 32, padding: '0 12px', fontSize: 12 }
const FILTERS = ['ALL', 'ACTIVE', 'SUSPENDED', 'PENDING', 'EXPIRED', 'CANCELLED']

export default function SubscriptionsPage() {
  const [rows, setRows] = useState([]), [counts, setCounts] = useState({}), [schools, setSchools] = useState([]), [plans, setPlans] = useState([])
  const [filter, setFilter] = useState('ALL'), [search, setSearch] = useState('')
  const [dlg, setDlg] = useState(null)            // { edit: sub } | { renew: true } | {}   -> assign / renew / edit form
  const [cancelling, setCancelling] = useState(null), [deleting, setDeleting] = useState(null), [reason, setReason] = useState('')
  const [f, setF] = useState({}), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)

  const load = useCallback(() => api('/subscriptions').then(r => { setRows(r.data.items); setCounts(r.data.counts || {}) }).catch(e => setErr(e.message)), [])
  useEffect(() => {
    load()
    api('/schools?limit=100').then(r => setSchools(r.data.items)).catch(() => {})
    api('/plans').then(r => setPlans(r.data.items)).catch(() => {})
  }, [load])

  const shown = useMemo(() => rows.filter(r => (filter === 'ALL' || r.status === filter) && (!search || `${r.schoolId?.name} ${r.schoolId?.code} ${r.planId?.name}`.toLowerCase().includes(search.toLowerCase()))), [rows, filter, search])
  const flash = msg => { setOk(msg); setErr('') }
  const run = async (fn, successMsg, after) => {
    setBusy(true); setErr('')
    try { const r = await fn(); flash(typeof successMsg === 'function' ? successMsg(r) : successMsg); after?.(); await load() }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }

  const openForm = (kind, s) => {
    setErr(''); setOk('')
    if (kind === 'edit') { setF({ planId: s.planId?._id, startDate: iso(s.startDate), endDate: iso(s.endDate), amount: s.amount, status: s.status }); setDlg({ edit: s }) }
    else if (kind === 'renew') { setF({ schoolId: s.schoolId?._id, planId: s.planId?._id, startDate: '', endDate: '' }); setDlg({ renew: s }) }
    else { setF({ schoolId: '', planId: '', startDate: '', endDate: '' }); setDlg({}) }
  }
  const save = e => {
    e.preventDefault()
    if (dlg.edit) return run(() => api(`/subscriptions/${dlg.edit._id}`, { method: 'PATCH', body: f }), 'Subscription updated.', () => setDlg(null))
    return run(() => api('/subscriptions/assign', { method: 'POST', body: { schoolId: f.schoolId, planId: f.planId, startDate: f.startDate || undefined, endDate: f.endDate || undefined } }), r => r.message || 'Subscription assigned.', () => setDlg(null))
  }
  const doCancel = e => { e.preventDefault(); run(() => api(`/subscriptions/${cancelling._id}/cancel`, { method: 'POST', body: { reason } }), r => r.message, () => { setCancelling(null); setReason('') }) }
  const reactivate = s => run(() => api(`/subscriptions/${s._id}/reactivate`, { method: 'POST' }), r => r.message)
  const doDelete = () => run(() => api(`/subscriptions/${deleting._id}`, { method: 'DELETE' }), r => r.message || 'Deleted.', () => setDeleting(null))

  const replaced = s => s.status === 'EXPIRED' && s.endedReason === 'RENEWED'   // superseded by a newer plan: history only
  const activeOf = useMemo(() => new Map(rows.filter(r => r.status === 'ACTIVE').map(r => [String(r.schoolId?._id), r])), [rows])
  const clash = !dlg?.edit && f.schoolId ? activeOf.get(String(f.schoolId)) : null   // this school already has a running plan
  const clashMsg = clash ? `${clash.schoolId?.name} already has an active ${clash.planId?.name || ''} plan (valid till ${fmtDate(clash.endDate)}). Cancel it first to assign a new plan.` : ''
  const canReactivate = s => ['CANCELLED', 'EXPIRED', 'SUSPENDED'].includes(s.status) && !replaced(s) && new Date(s.endDate) > new Date()
  return <>
    <PageHeader title="School subscriptions" description="Assign or renew plans, edit dates, cancel, reactivate or delete." action={<button className="primary-button" onClick={() => openForm('assign')}><Plus size={17} /> Assign / renew</button>} />
    <OkBox msg={ok} /><ErrorBox msg={!dlg && !cancelling && !deleting ? err : ''} />
    <div className="chip-row">{FILTERS.map(k => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{k === 'ALL' ? 'All' : k[0] + k.slice(1).toLowerCase()}<b>{k === 'ALL' ? rows.length : counts[k] || 0}</b></button>)}</div>
    <section className="panel listing-panel">
      <div className="list-toolbar"><div className="search-box list-search"><Search size={16} /><input placeholder="Search school or plan…" value={search} onChange={e => setSearch(e.target.value)} /></div></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>School</th><th>Plan</th><th>Start</th><th>Ends</th><th>Amount</th><th>Status</th><th className="action-col">Action</th></tr></thead>
        <tbody>{shown.map(r => <tr key={r._id}>
          <td><strong>{r.schoolId?.name || 'Deleted school'}</strong>{r.schoolId?.code && <span className="muted-line">{r.schoolId.code}</span>}</td>
          <td>{r.planId?.name || '—'}</td><td>{fmtDate(r.startDate)}</td>
          <td>{fmtDate(r.endDate)}{r.status === 'ACTIVE' && <span className={`muted-line ${r.daysLeft <= 30 ? 'warn-text' : ''}`}>{r.daysLeft} day(s) left</span>}</td>
          <td>{money(r.amount)}</td>
          <td><span className={`status-pill ${r.status.toLowerCase()}`}><i />{r.status}</span>{r.status === 'CANCELLED' && <span className="muted-line">{fmtDate(r.cancelledAt)}{r.cancelReason ? ` · ${r.cancelReason}` : ''}</span>}{r.status === 'EXPIRED' && r.endedReason === 'RENEWED' && <span className="muted-line">Replaced by a newer plan</span>}{r.status === 'SUSPENDED' && <span className="muted-line">School suspended{r.suspendedAt ? ` on ${fmtDate(r.suspendedAt)}` : ''} · active again when the school is set to Active</span>}</td>
          <td><RowButtons
            extra={<>
              {r.status === 'ACTIVE' && <button className="secondary-button" style={{ ...small, color: '#c2710c', borderColor: '#f3d9b5' }} onClick={() => { setErr(''); setReason(''); setCancelling(r) }}>Cancel</button>}
              {canReactivate(r) && <button className="secondary-button" style={small} onClick={() => reactivate(r)} disabled={busy}>Reactivate</button>}
              {['CANCELLED', 'EXPIRED'].includes(r.status) && !replaced(r) && !canReactivate(r) && <button className="secondary-button" style={small} onClick={() => openForm('renew', r)}>Renew</button>}
            </>}
            onEdit={() => openForm('edit', r)} onDelete={() => { setErr(''); setDeleting(r) }} /></td></tr>)}</tbody></table>
        {!shown.length && <div className="empty-state">{rows.length ? 'No subscriptions match this filter.' : 'No subscriptions yet.'}</div>}</div>
    </section>
    <OnlinePlanPayments refreshKey={rows.length} />

    {dlg && <Modal title={dlg.edit ? 'Edit subscription' : dlg.renew ? 'Renew subscription' : 'Assign / renew subscription'} subtitle={dlg.edit ? `${dlg.edit.schoolId?.name || ''}` : 'A school can have only one active plan. Cancel the running plan before assigning a new one. Dates are optional — the plan’s billing cycle is used.'} onClose={() => setDlg(null)}>
      <form onSubmit={save}>
        {!dlg.edit && <label className="field-label">School<select className="plain-input" required value={f.schoolId} onChange={e => setF({ ...f, schoolId: e.target.value })}><option value="">Select school</option>{schools.map(s => { const a = activeOf.get(String(s._id)); return <option key={s._id} value={s._id}>{s.name}{a ? ` — active (${a.planId?.name || 'plan'})` : ''}</option> })}</select></label>}
        <label className="field-label">Plan<select className="plain-input" required value={f.planId || ''} onChange={e => setF({ ...f, planId: e.target.value })}><option value="">Select plan</option>{plans.filter(p => p.isActive || p._id === f.planId).map(p => <option key={p._id} value={p._id}>{p.name} — ₹{p.price}</option>)}</select></label>
        <label className="field-label">Start date<input className="plain-input" type="date" value={f.startDate || ''} onChange={e => setF({ ...f, startDate: e.target.value })} /></label>
        <label className="field-label">End date<input className="plain-input" type="date" value={f.endDate || ''} onChange={e => setF({ ...f, endDate: e.target.value })} /></label>
        {dlg.edit && <><label className="field-label">Amount (₹)<input className="plain-input" type="number" min="0" value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></label>
          <label className="field-label">Status<select className="plain-input" value={f.status} onChange={e => setF({ ...f, status: e.target.value })}>{['ACTIVE', 'SUSPENDED', 'PENDING', 'EXPIRED', 'CANCELLED'].map(x => <option key={x}>{x}</option>)}</select></label></>}
        <ErrorBox msg={clashMsg || err} /><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDlg(null)}>Close</button><button className="primary-button" disabled={busy || !!clash}>{busy ? 'Saving…' : 'Save'}</button></div>
      </form></Modal>}

    {cancelling && <Modal title="Cancel subscription" subtitle={`${cancelling.schoolId?.name} · ${cancelling.planId?.name}`} onClose={() => setCancelling(null)}>
      <form onSubmit={doCancel}>
        <p style={{ fontSize: 13, lineHeight: 1.6, margin: 0 }}>The school will <strong>lose access immediately</strong> (its logins get “Subscription expired”). Its data is kept, and you can reactivate or assign a new plan later.</p>
        <label className="field-label">Reason (optional)<input className="plain-input" maxLength={300} placeholder="e.g. Payment not received" value={reason} onChange={e => setReason(e.target.value)} /></label>
        <ErrorBox msg={err} /><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setCancelling(null)}>Keep subscription</button><button className="primary-button" style={{ background: '#c2710c', boxShadow: 'none', borderColor: '#c2710c' }} disabled={busy}>{busy ? 'Cancelling…' : 'Cancel subscription'}</button></div>
      </form></Modal>}

    {deleting && <Modal title="Delete subscription record" subtitle={`${deleting.schoolId?.name} · ${deleting.planId?.name} · ${deleting.status}`} onClose={() => setDeleting(null)}>
      <p style={{ fontSize: 13, lineHeight: 1.6, margin: 0 }}>This removes the record permanently{deleting.status === 'ACTIVE' ? <>. <strong className="danger-text">It is currently ACTIVE</strong> — if it is a renewal, the previous plan is restored, otherwise the school loses access. To stop a school but keep history, use Cancel instead.</> : '.'}</p>
      <ErrorBox msg={err} /><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDeleting(null)}>Keep</button><button className="primary-button" style={{ background: '#c53030', boxShadow: 'none', borderColor: '#c53030' }} disabled={busy} onClick={doDelete}>{busy ? 'Deleting…' : 'Delete'}</button></div>
    </Modal>}
  </>
}
