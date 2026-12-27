import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, NoAccess, downloadCsv, fmtDateTime, money, usePerm } from '../../../components/common/ui'
import { api } from '../../../api/client'

const STATUS = { PAID: ['Paid', '#0f9f6e', '#e6f8ef'], CREATED: ['Not finished', '#b45309', '#fef3c7'], FAILED: ['Not completed', '#64748b', '#f1f5f9'] }

// School Admin: fees parents paid online (Razorpay). Each paid one is also on its invoice with an ONLINE receipt.
export default function OnlinePaymentsPage() {
  const { can, loaded } = usePerm('FEES')
  const [rows, setRows] = useState([]), [avail, setAvail] = useState(null), [filter, setFilter] = useState('PAID'), [q, setQ] = useState(''), [err, setErr] = useState('')
  const load = useCallback(() => api(`/school/online-payments${filter ? `?status=${filter}` : ''}`).then(r => setRows(r.data.items)).catch(e => setErr(e.message)), [filter])
  useEffect(() => { load() }, [load])
  useEffect(() => { api('/school/online-payments/available').then(r => setAvail(r.data)).catch(() => {}) }, [])
  const shown = useMemo(() => rows.filter(r => !q || `${r.student} ${r.admissionNo} ${r.title} ${r.receiptNo} ${r.paymentId}`.toLowerCase().includes(q.toLowerCase())), [rows, q])
  const total = shown.filter(r => r.status === 'PAID').reduce((a, r) => a + Number(r.amount || 0), 0)
  if (loaded && !can('view')) return <><PageHeader title="Online payments" description="" /><NoAccess what="online payments" /></>
  return <>
    <PageHeader title="Online payments" description="Fees paid by parents through Razorpay. Each payment is added to its invoice with a receipt."
      action={<button className="secondary-button" disabled={!shown.length} onClick={() => downloadCsv('online-payments.csv', [['Date', 'Student', 'Admission no', 'Invoice', 'Amount', 'Method', 'Status', 'Receipt', 'Razorpay payment ID'],
        ...shown.map(r => [fmtDateTime(r.paidAt || r.createdAt), r.student, r.admissionNo, r.title, r.amount, r.method || '', STATUS[r.status]?.[0] || r.status, r.receiptNo || '', r.paymentId || ''])])}>Export CSV</button>} />
    {avail && !avail.enabled && <div className="panel" style={{ marginBottom: 14, fontSize: 13, background: '#fffbeb', borderColor: '#fde68a', color: '#92400e' }}>Online payment is off. Turn it on in <Link to="/school/settings">Settings → Online payments</Link>.</div>}
    <ErrorBox msg={err} />
    <div className="chip-row">{[['PAID', 'Paid'], ['CREATED', 'Not finished'], ['', 'All']].map(([k, l]) => <button key={l} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}</div>
    <section className="panel listing-panel">
      <div className="list-toolbar"><div className="search-box list-search"><Search size={16} /><input placeholder="Search student, receipt, payment ID…" value={q} onChange={e => setQ(e.target.value)} /></div>
        <strong style={{ fontSize: 13 }}>Paid: {money(total)}</strong></div>
      {shown.length ? <div className="table-scroll"><table className="data-table">
        <thead><tr><th>Date</th><th>Student</th><th>Invoice</th><th>Amount</th><th>Method</th><th>Status</th><th>Receipt</th><th>Payment ID</th></tr></thead>
        <tbody>{shown.map(r => { const [t, c, bg] = STATUS[r.status] || [r.status]; return <tr key={r._id}>
          <td>{fmtDateTime(r.paidAt || r.createdAt)}</td><td>{r.student}{r.admissionNo ? ` (${r.admissionNo})` : ''}</td><td>{r.title}</td><td>{money(r.amount)}</td>
          <td>{r.method ? r.method.toUpperCase() : '—'}</td><td><span className="status-pill" style={{ color: c, background: bg }}>{t}</span></td><td>{r.receiptNo || '—'}</td><td style={{ fontFamily: 'monospace' }}>{r.paymentId || '—'}</td>
        </tr> })}</tbody></table></div> : <div className="empty-state">No online payments here yet.</div>}
    </section>
  </>
}
