import { useEffect, useState } from 'react'
import PageHeader from '../../../components/common/PageHeader'
import { api } from '../../../api/client'
const d = v => new Date(v).toISOString().slice(0, 10)
export default function SubscriptionsPage() {
  const [rows, setRows] = useState([]), [err, setErr] = useState('')
  useEffect(() => { api('/subscriptions').then(r => setRows(r.data.items)).catch(e => setErr(e.message)) }, [])
  return <><PageHeader eyebrow="SAAS MANAGEMENT" title="School subscriptions" description="Plans, billing periods and renewal dates per school." />
    {err && <div className="form-error">{err}</div>}
    <section className="panel listing-panel"><div className="table-scroll"><table className="data-table"><thead><tr><th>School</th><th>Plan</th><th>Start</th><th>Ends</th><th>Amount</th><th>Status</th></tr></thead>
      <tbody>{rows.map(r => <tr key={r._id}><td><strong>{r.schoolId?.name}</strong></td><td>{r.planId?.name}</td><td>{d(r.startDate)}</td><td>{d(r.endDate)}</td><td>₹{r.amount}</td><td><span className={`status-pill ${r.status.toLowerCase()}`}><i />{r.status}</span></td></tr>)}</tbody></table>
      {!rows.length && <div className="empty-state">No subscriptions yet.</div>}</div></section></>
}
