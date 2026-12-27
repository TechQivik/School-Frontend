import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, CreditCard, ShieldCheck } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, OkBox, fmtDate, money } from '../../../components/common/ui'
import { api } from '../../../api/client'
import { payWithCheckout } from '../../../api/razorpay'
import { useAuth } from '../../../context/AuthContext'

const cycle = c => c === 'MONTHLY' ? 'month' : 'year'

// School Admin: the school's plan, renew / change it and pay online (Razorpay, paid to the platform).
export default function BillingPage() {
  const { user, refreshUser } = useAuth()
  const [d, setD] = useState(null), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState('')
  const load = useCallback(() => api('/billing').then(r => setD(r.data)).catch(e => setErr(e.message)), [])
  useEffect(() => { load() }, [load])

  const pay = async plan => {
    setBusy(plan._id); setErr(''); setOk('')
    try {
      const r = await api('/billing/order', { method: 'POST', body: { planId: plan._id } })
      const resp = await payWithCheckout(r.data.checkout)
      const v = await api('/billing/verify', { method: 'POST', body: resp })
      setOk(v.message)
      await load()
      if (user?.subscriptionExpired) await refreshUser()
    } catch (e) { if (!e.cancelled) setErr(e.message) } finally { setBusy('') }
  }

  const sub = d?.subscription
  const expired = !sub || sub.status !== 'ACTIVE'
  const current = sub?.plan?._id
  return <>
    <PageHeader title="Plan & billing" description="Your school's plan. Renew it or change it, and pay online with UPI, card or net banking." />
    <OkBox msg={ok} /><ErrorBox msg={err} />
    {d && <>
      <section className="panel" style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap', borderColor: expired ? '#fecaca' : undefined, background: expired ? '#fff7f7' : undefined }}>
        <div style={{ width: 52, height: 52, borderRadius: 14, display: 'grid', placeItems: 'center', background: expired ? '#fee2e2' : '#e6f8ef', color: expired ? '#b91c1c' : '#0f9f6e' }}>{expired ? <CreditCard /> : <ShieldCheck />}</div>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h3 style={{ margin: 0, font: '700 17px Manrope' }}>{sub?.plan?.name ? `${sub.plan.name} plan` : 'No plan yet'}</h3>
          <p style={{ margin: '6px 0 0', color: '#64748b', fontSize: 13 }}>
            {expired ? (sub ? `Your plan ended on ${fmtDate(sub.endDate)}. Renew it to open the school workspace again.` : 'Choose a plan to start using the school workspace.')
              : `Active till ${fmtDate(sub.endDate)} · ${sub.daysLeft} day(s) left`}
          </p>
        </div>
        <span className="status-pill" style={expired ? { background: '#fee2e2', color: '#b91c1c' } : undefined}><i style={expired ? { background: '#ef4444' } : undefined} />{expired ? 'Expired' : 'Active'}</span>
      </section>

      {!d.online && <div className="panel" style={{ marginTop: 14, fontSize: 13, color: '#92400e', background: '#fffbeb', borderColor: '#fde68a' }}>Online plan payment is not available yet. Please contact the TechQivik team to renew.</div>}
      {d.online && d.mode === 'TEST' && <div className="panel" style={{ marginTop: 14, fontSize: 12.5, color: '#1e40af', background: '#eff6ff', borderColor: '#bfdbfe' }}>Test mode: use Razorpay test cards or test UPI (success@razorpay). No real money is taken.</div>}

      <div className="plans-grid" style={{ marginTop: 16 }}>
        {d.plans.map(p => {
          const isCurrent = p._id === current
          return <section key={p._id} className="panel pricing-card" style={isCurrent ? { borderColor: '#6b61dc', boxShadow: '0 0 0 2px #6b61dc33' } : undefined}>
            <div className="pricing-top"><strong>{p.name}</strong>{isCurrent && <span className="status-pill">Current</span>}</div>
            <h2>{money(p.price)} <small>/ {cycle(p.billingCycle)}</small></h2>
            <p>{p.description || `${p.modules} modules`}</p>
            <div className="pricing-divider" />
            <ul style={{ minHeight: 0 }}>
              <li><CheckCircle2 size={14} /> Up to {p.maxStudents} students</li>
              <li><CheckCircle2 size={14} /> {p.maxBranches} branch{p.maxBranches > 1 ? 'es' : ''}</li>
              <li><CheckCircle2 size={14} /> {p.modules} modules</li>
            </ul>
            <button className="primary-button full-button" disabled={!d.online || !!busy} onClick={() => pay(p)}>
              {busy === p._id ? 'Opening Razorpay…' : isCurrent && !expired ? `Renew – add 1 ${cycle(p.billingCycle)}` : isCurrent ? 'Renew now' : current && !expired ? 'Switch to this plan' : 'Choose & pay'}
            </button>
            {isCurrent && !expired && <p className="muted-note">Paying early adds one more {cycle(p.billingCycle)} after {fmtDate(sub.endDate)}.</p>}
            {current && !isCurrent && !expired && <p className="muted-note">Switching starts the new plan today.</p>}
          </section>
        })}
      </div>

      <section className="panel listing-panel" style={{ marginTop: 17 }}>
        <div className="panel-heading"><div><h3>Payments</h3><p>Plan payments made online</p></div></div>
        {d.payments.length ? <div className="table-scroll"><table className="data-table">
          <thead><tr><th>Date</th><th>Plan</th><th>Amount</th><th>Status</th><th>Receipt</th><th>Valid till</th></tr></thead>
          <tbody>{d.payments.map(p => <tr key={p._id}>
            <td>{fmtDate(p.paidAt || p.createdAt)}</td><td>{p.plan}</td><td>{money(p.amount)}</td>
            <td>{p.status === 'PAID' ? 'Paid' : p.status === 'FAILED' ? 'Not completed' : 'Waiting'}</td><td>{p.receiptNo || '—'}</td><td>{p.validTill ? fmtDate(p.validTill) : '—'}</td>
          </tr>)}</tbody></table></div> : <div className="empty-state">No online plan payments yet.</div>}
      </section>
    </>}
  </>
}
