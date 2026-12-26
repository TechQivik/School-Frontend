// Super Admin: create a complete sample school (LKG–12 × 3 sections × 25 students, every module filled) and delete it in one step.
import { useEffect, useRef, useState } from 'react'
import { Copy, Database, Trash2 } from 'lucide-react'
import { api } from '../../../api/client'
import { ErrorBox, Modal } from '../../../components/common/ui'
import { useConfirm } from '../../../components/common/ConfirmProvider'

export default function DemoSchoolButton({ onChanged }) {
  const [open, setOpen] = useState(false)
  return <>
    <button className="secondary-button" onClick={() => setOpen(true)} data-testid="demo-open"><Database size={16} /> Demo school</button>
    {open && <DemoSchoolDialog onClose={() => setOpen(false)} onChanged={onChanged} />}
  </>
}

function DemoSchoolDialog({ onClose, onChanged }) {
  const confirm = useConfirm()
  const [st, setSt] = useState(null), [f, setF] = useState({ name: 'Techqivik Demo School', code: 'DEMO', password: '', perSection: 25 }), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const timer = useRef(null)
  const load = async () => { try { const r = await api('/admin/demo-school'); setSt(r.data); if (r.data.job?.status === 'RUNNING') timer.current = setTimeout(load, 2000); else if (r.data.job?.status === 'DONE') onChanged?.() } catch (e) { setErr(e.message) } }
  useEffect(() => { load(); return () => clearTimeout(timer.current) }, [])
  const create = async () => {
    setErr(''); setBusy(true)
    try { await api('/admin/demo-school', { method: 'POST', body: f }); setTimeout(load, 800) } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const remove = async s => {
    if (!(await confirm(`Delete ${s.name} (${s.code}) and all its sample students, staff, fees, marks and logins? This cannot be undone.`, { title: 'Delete demo school?', confirmLabel: 'Delete', destructive: true }))) return
    setErr(''); try { await api(`/admin/demo-school/${s._id}`, { method: 'DELETE' }); await load(); onChanged?.() } catch (e) { setErr(e.message) }
  }
  const job = st?.job, res = job?.status === 'DONE' ? job.result : null
  const copy = () => navigator.clipboard?.writeText(res.logins.map(l => `${l.role}: ${l.email}`).join('\n') + `\nPassword: (the one you chose)\n${res.pattern}`)
  return <Modal title="Demo school" subtitle="A complete sample school for demos and testing: LKG to Class 12, sections A, B, C, 25 students each, with data in every module." onClose={onClose} wide>
    <div data-testid="demo-dialog" style={{ display: 'grid', gap: 14 }}>
      <ErrorBox msg={err} />
      {!st ? <p className="muted-line">Loading…</p> : job?.status === 'RUNNING' ? <div className="panel" style={{ textAlign: 'center', padding: 24 }} data-testid="demo-running">
        <div className="ws-spinner" style={{ margin: '0 auto 10px', width: 28, height: 28, border: '3px solid #dbe3f0', borderTopColor: '#1d63ed', borderRadius: '50%', animation: 'wsspin 1s linear infinite' }} />
        <b>Creating the demo school…</b><p className="muted-line">{job.step}. This takes about 1–2 minutes – you can keep this open.</p></div>
      : res ? <div className="panel" data-testid="demo-done" style={{ display: 'grid', gap: 10 }}>
        <b style={{ color: '#15803d' }}>✓ {res.name} ({res.code}) is ready – academic year {res.academicYear}</b>
        <div className="demo-stats">{[['Classes', res.totals.classes], ['Students', res.totals.students], ['Teachers', res.totals.teachers], ['Office staff', res.totals.officeStaff], ['Subjects', res.totals.subjects], ['Timetable periods', res.totals.timetablePeriods], ['Fee invoices', res.totals.feeInvoices], ['Exam marks', res.totals.marks], ['Attendance sheets', res.totals.attendance], ['Logins', res.totals.users]].map(([k, v]) => <div key={k}><small>{k}</small><b>{(v || 0).toLocaleString('en-IN')}</b></div>)}</div>
        <table className="data-table"><thead><tr><th>Login</th><th>E-mail</th></tr></thead><tbody>{res.logins.map(l => <tr key={l.email}><td>{l.role}</td><td><code>{l.email}</code></td></tr>)}</tbody></table>
        <p className="muted-line">Password for every demo login: the one you chose. {res.pattern}.</p>
        <button className="secondary-button" style={{ justifySelf: 'start' }} onClick={copy}><Copy size={14} /> Copy logins</button>
      </div>
      : <div className="panel" style={{ display: 'grid', gap: 10 }}>
        {job?.status === 'FAILED' && <div className="form-error">Last try failed: {job.error}</div>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          <label className="field-label">School name<input className="plain-input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
          <label className="field-label">School code<input className="plain-input" value={f.code} onChange={e => setF({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12) })} data-testid="demo-code" /></label>
          <label className="field-label">Password for all demo logins (min 10)<input className="plain-input" type="text" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} placeholder="e.g. Demo@2026School" data-testid="demo-password" /></label>
          <label className="field-label">Students per section<input className="plain-input" type="number" min="1" max="60" value={f.perSection} onChange={e => setF({ ...f, perSection: e.target.value })} /></label>
        </div>
        <p className="muted-line">Creates 42 classes, all subjects class-wise, teachers and office staff, a clash-free timetable, 40 days of attendance, 3-term fees with payments, quarterly and half-yearly marks, homework, transport (6 routes), payroll, events, admissions, visitors, gate passes and more. Logins end with @{(f.code || 'demo').toLowerCase()}.example. All names and numbers are made up. WhatsApp stays off for this school.</p>
        <button className="primary-button" style={{ justifySelf: 'start' }} disabled={busy || f.password.length < 10 || !f.code} onClick={create} data-testid="demo-create">{busy ? 'Starting…' : 'Create demo school'}</button>
      </div>}
      {!!st?.schools?.length && <div>
        <b>Demo schools</b>
        <table className="data-table" style={{ marginTop: 6 }}><tbody>{st.schools.map(s => <tr key={s._id}><td>{s.name}</td><td>{s.code}</td><td style={{ textAlign: 'right' }}><button className="secondary-button" style={{ color: '#c53030' }} disabled={job?.status === 'RUNNING'} onClick={() => remove(s)} data-testid="demo-delete"><Trash2 size={14} /> Delete</button></td></tr>)}</tbody></table>
      </div>}
    </div>
    <style>{`.demo-stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}.demo-stats div{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:8px 10px}.demo-stats small{display:block;color:#64748b;font-size:11.5px}.demo-stats b{font-size:17px}@keyframes wsspin{to{transform:rotate(360deg)}}`}</style>
  </Modal>
}
