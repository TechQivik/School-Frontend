import { useState } from 'react'
import { api } from '../../api/client'
import { useConfirm } from '../../components/common/ConfirmProvider'

const money = amount => `₹${Number(amount || 0).toLocaleString('en-IN')}`

export default function InvoicePaymentsPanel({ values }) {
  const confirm = useConfirm()
  const [payments, setPayments] = useState(values.payments || [])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const decide = async (payment, status) => {
    const approved = status === 'APPROVED'
    if (!(await confirm(
      approved ? `Confirm that ₹${Number(payment.amount || 0).toLocaleString('en-IN')} was received?` : 'Reject this parent-reported payment?',
      { title: approved ? 'Confirm payment received' : 'Reject payment report', confirmLabel: approved ? 'Confirm received' : 'Reject payment', destructive: !approved }
    ))) return
    setBusy(String(payment._id)); setError('')
    try {
      const response = await api(`/school/fee-invoices/${values._id}/payments/${payment._id}/decision`, { method: 'PATCH', body: { status } })
      setPayments(response.data.invoice.payments || [])
    } catch (e) { setError(e.message) } finally { setBusy('') }
  }
  const pending = payments.filter(payment => payment.approvalStatus === 'PENDING')
  return <div className="field-label">
    <span>Payment reports awaiting confirmation</span>
    {error && <span style={{ color: '#c53030', fontSize: 12 }}>{error}</span>}
    {pending.length ? pending.map(payment => <div key={payment._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, border: '1px solid #dbe3ee', borderRadius: 8, padding: 10 }}>
      <span>{money(payment.amount)} · {payment.mode || 'Payment'}{payment.ref ? ` · Ref ${payment.ref}` : ''}<small style={{ display: 'block', color: '#64748b' }}>{payment.paidAt ? new Date(payment.paidAt).toLocaleString('en-IN') : 'Reported by parent'}</small></span>
      <span style={{ display: 'flex', gap: 6 }}>
        <button type="button" className="primary-button" disabled={!!busy} onClick={() => decide(payment, 'APPROVED')}>{busy === String(payment._id) ? 'Saving…' : 'Confirm received'}</button>
        <button type="button" className="secondary-button" disabled={!!busy} onClick={() => decide(payment, 'REJECTED')}>Reject</button>
      </span>
    </div>) : <div className="plain-input">No payment reports are waiting for confirmation.</div>}
  </div>
}
