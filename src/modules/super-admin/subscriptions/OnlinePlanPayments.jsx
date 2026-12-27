import { useEffect, useState } from 'react'
import { fmtDateTime, money } from '../../../components/common/ui'
import { api } from '../../../api/client'

// Super Admin: plans schools paid online (Razorpay, platform account). Each one has already renewed the school's plan.
export default function OnlinePlanPayments({ refreshKey }) {
  const [d, setD] = useState(null), [err, setErr] = useState('')
  useEffect(() => { api('/subscriptions/online-payments').then(r => setD(r.data)).catch(e => setErr(e.message)) }, [refreshKey])
  const total = (d?.items || []).reduce((a, r) => a + Number(r.amount || 0), 0)
  return <section className="panel listing-panel" style={{ marginTop: 17 }}>
    <div className="panel-heading"><div><h3>Paid online by schools</h3>
      <p>{d ? (d.online ? `Razorpay ${d.mode === 'LIVE' ? 'live' : 'test'} mode · ${money(total)} received` : 'Online plan payment is off: add the RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET secrets in Cloudflare.') : err}</p></div></div>
    {d?.items?.length ? <div className="table-scroll"><table className="data-table">
      <thead><tr><th>Paid on</th><th>School</th><th>Plan</th><th>Amount</th><th>Method</th><th>Valid till</th><th>Receipt</th><th>Payment ID</th></tr></thead>
      <tbody>{d.items.map(r => <tr key={r._id}>
        <td>{fmtDateTime(r.paidAt)}</td><td><strong>{r.school}</strong>{r.schoolCode && <span className="muted-line">{r.schoolCode}</span>}</td><td>{r.plan}</td><td>{money(r.amount)}</td>
        <td>{r.method ? r.method.toUpperCase() : '—'}</td><td>{r.validTill ? new Date(r.validTill).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
        <td>{r.receiptNo || '—'}</td><td style={{ fontFamily: 'monospace' }}>{r.paymentId || '—'}</td></tr>)}</tbody></table></div>
      : <div className="empty-state">{d ? 'No plan has been paid online yet.' : ''}</div>}
  </section>
}
