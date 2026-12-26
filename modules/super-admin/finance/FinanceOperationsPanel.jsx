import { useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, Plus } from 'lucide-react'
import { api } from '../../../api/client'
import { downloadCsv, fmtDate, money, Modal, RowButtons } from '../../../components/common/ui'

const COLORS = ['#1d63ed', '#22b8f0', '#0a2463', '#60a5fa', '#0f9f6e', '#f0a020']
const localToday = () => {
  const today = new Date()
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset())
  return today.toISOString().slice(0, 10)
}
const currentPeriod = () => localToday().slice(0, 7)
const toQuery = values => {
  const params = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => { if (value !== '' && value != null) params.set(key, value) })
  return params.toString()
}
const emptyEntry = () => ({ type: 'EXPENSE', title: '', category: '', amount: '', date: localToday(), paymentMethod: '', reference: '', description: '', counterparty: '', counterpartyGstin: '', invoiceNumber: '', taxRate: '0', taxAmount: '0', taxType: 'NONE', settlementAccount: 'BANK' })

export default function FinanceOperationsPanel({ section, filters, refresh, onChanged, onError, onSuccess }) {
  const [period, setPeriod] = useState(currentPeriod())
  const [budgets, setBudgets] = useState({ items: [], totalBudget: 0, totalActual: 0 })
  const [recurring, setRecurring] = useState([])
  const [contacts, setContacts] = useState([])
  const [reports, setReports] = useState(null), [trialBalance, setTrialBalance] = useState(null)
  const [budgetDialog, setBudgetDialog] = useState(null), [budgetForm, setBudgetForm] = useState({ name: '', category: '', period: currentPeriod(), amount: '', notes: '' })
  const [recurringDialog, setRecurringDialog] = useState(null), [recurringForm, setRecurringForm] = useState({ entry: emptyEntry(), frequency: 'MONTHLY', nextDueDate: localToday(), anchorDay: Number(localToday().slice(-2)), endDate: '' })
  const [contactDialog, setContactDialog] = useState(null), [contactForm, setContactForm] = useState({ type: 'VENDOR', name: '', gstin: '', email: '', phone: '', notes: '' })
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (section !== 'budgets') return
    api(`/admin/finance/budgets?period=${encodeURIComponent(period)}`).then(result => setBudgets(result.data)).catch(error => onError(error.message))
  }, [section, period, refresh, onError])
  useEffect(() => {
    if (section !== 'recurring') return
    api('/admin/finance/recurring').then(result => setRecurring(result.data.items)).catch(error => onError(error.message))
  }, [section, refresh, onError])
  useEffect(() => {
    if (section !== 'contacts') return
    api('/admin/finance/counterparties').then(result => setContacts(result.data.items)).catch(error => onError(error.message))
  }, [section, refresh, onError])
  useEffect(() => {
    if (section !== 'reports') return
    api(`/admin/finance/reports?${toQuery(filters)}`).then(result => setReports(result.data)).catch(error => onError(error.message))
  }, [section, filters.from, filters.to, filters.type, filters.search, refresh, onError])
  useEffect(() => {
    if (section !== 'accounting') return
    api(`/admin/finance/trial-balance?${toQuery({ from: filters.from, to: filters.to })}`).then(result => setTrialBalance(result.data)).catch(error => onError(error.message))
  }, [section, filters.from, filters.to, refresh, onError])

  const saveBudget = async event => {
    event.preventDefault()
    setBusy(true); onError('')
    try {
      await api(budgetDialog.edit ? `/admin/finance/budgets/${budgetDialog.edit._id}` : '/admin/finance/budgets', {
        method: budgetDialog.edit ? 'PATCH' : 'POST',
        body: { ...budgetForm, amount: Number(budgetForm.amount) },
      })
      setBudgetDialog(null); onSuccess(budgetDialog.edit ? 'Budget updated.' : 'Budget saved.')
      onChanged()
    } catch (error) { onError(error.message) } finally { setBusy(false) }
  }
  const saveRecurring = async event => {
    event.preventDefault()
    setBusy(true); onError('')
    try {
      await api(recurringDialog.edit ? `/admin/finance/recurring/${recurringDialog.edit._id}` : '/admin/finance/recurring', {
        method: recurringDialog.edit ? 'PATCH' : 'POST',
        body: {
          entry: { ...recurringForm.entry, amount: Number(recurringForm.entry.amount), taxRate: Number(recurringForm.entry.taxRate), taxAmount: Number(recurringForm.entry.taxAmount) },
          frequency: recurringForm.frequency, nextDueDate: recurringForm.nextDueDate, anchorDay: recurringForm.anchorDay, endDate: recurringForm.endDate,
          ...(recurringDialog.edit ? { isActive: recurringForm.isActive } : {}),
        },
      })
      setRecurringDialog(null); onSuccess(recurringDialog.edit ? 'Recurring schedule updated.' : 'Recurring schedule saved.')
      onChanged()
    } catch (error) { onError(error.message) } finally { setBusy(false) }
  }
  const removeBudget = async budget => {
    if (!window.confirm(`Delete the ${budget.name} budget? Its audit history will be kept.`)) return
    try {
      await api(`/admin/finance/budgets/${budget._id}`, { method: 'DELETE' })
      onSuccess('Budget deleted.'); onChanged()
    } catch (error) { onError(error.message) }
  }
  const saveContact = async event => {
    event.preventDefault()
    setBusy(true); onError('')
    try {
      await api(contactDialog.edit ? `/admin/finance/counterparties/${contactDialog.edit._id}` : '/admin/finance/counterparties', {
        method: contactDialog.edit ? 'PATCH' : 'POST', body: contactForm,
      })
      setContactDialog(null); onSuccess(contactDialog.edit ? 'Contact updated.' : 'Contact saved.')
      onChanged()
    } catch (error) { onError(error.message) } finally { setBusy(false) }
  }
  const removeContact = async contact => {
    if (!window.confirm(`Delete ${contact.name}? Existing ledger entries will retain their counterparty details.`)) return
    try {
      await api(`/admin/finance/counterparties/${contact._id}`, { method: 'DELETE' })
      onSuccess('Contact deleted.'); onChanged()
    } catch (error) { onError(error.message) }
  }
  const toggleRecurring = async schedule => {
    try {
      await api(`/admin/finance/recurring/${schedule._id}`, {
        method: 'PATCH',
        body: { entry: schedule.entry, frequency: schedule.frequency, nextDueDate: new Date(schedule.nextDueDate).toISOString().slice(0, 10), anchorDay: schedule.anchorDay, endDate: schedule.endDate ? new Date(schedule.endDate).toISOString().slice(0, 10) : '', isActive: !schedule.isActive },
      })
      onSuccess(schedule.isActive ? 'Recurring schedule paused.' : 'Recurring schedule resumed.')
      onChanged()
    } catch (error) { onError(error.message) }
  }
  const openBudget = budget => {
    setBudgetForm(budget ? { name: budget.name, category: budget.category, period: budget.period, amount: String(budget.amount), notes: budget.notes || '' } : { name: '', category: '', period, amount: '', notes: '' })
    setBudgetDialog(budget ? { edit: budget } : {})
    onError('')
  }
  const openRecurring = schedule => {
    setRecurringForm(schedule ? {
      entry: { ...emptyEntry(), ...schedule.entry, amount: String(schedule.entry.amount), taxRate: String(schedule.entry.taxRate || 0), taxAmount: String(schedule.entry.taxAmount || 0), date: localToday() },
      frequency: schedule.frequency, nextDueDate: new Date(schedule.nextDueDate).toISOString().slice(0, 10), anchorDay: schedule.anchorDay,
      endDate: schedule.endDate ? new Date(schedule.endDate).toISOString().slice(0, 10) : '', isActive: schedule.isActive,
    } : { entry: emptyEntry(), frequency: 'MONTHLY', nextDueDate: localToday(), anchorDay: Number(localToday().slice(-2)), endDate: '', isActive: true })
    setRecurringDialog(schedule ? { edit: schedule } : {})
    onError('')
  }
  const openContact = contact => {
    setContactForm(contact ? {
      type: contact.type, name: contact.name, gstin: contact.gstin || '',
      email: contact.email || '', phone: contact.phone || '', notes: contact.notes || '',
    } : { type: 'VENDOR', name: '', gstin: '', email: '', phone: '', notes: '' })
    setContactDialog(contact ? { edit: contact } : {})
    onError('')
  }

  if (section === 'contacts') return <>
    <section className="panel">
      <div className="panel-heading"><div><h3>Vendors & customers</h3><p>Save counterparties for quick selection in income and expense entries. Existing entries retain the name and GSTIN recorded at the time.</p></div><button className="primary-button" onClick={() => openContact()}><Plus size={16} /> Add contact</button></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Name</th><th>Type</th><th>GSTIN</th><th>Email</th><th>Phone</th><th className="action-col">Action</th></tr></thead><tbody>
        {contacts.map(contact => <tr key={contact._id}><td><strong>{contact.name}</strong></td><td>{contact.type}</td><td>{contact.gstin || '—'}</td><td>{contact.email || '—'}</td><td>{contact.phone || '—'}</td><td><RowButtons onEdit={() => openContact(contact)} onDelete={() => removeContact(contact)} /></td></tr>)}
      </tbody></table>{!contacts.length && <div className="empty-state">No vendors or customers saved yet.</div>}</div>
    </section>
    {contactDialog && <Modal title={contactDialog.edit ? 'Edit contact' : 'Add vendor or customer'} onClose={() => setContactDialog(null)}><form onSubmit={saveContact}>
      <label className="field-label">Type<select className="plain-input" value={contactForm.type} onChange={event => setContactForm({ ...contactForm, type: event.target.value })}><option value="VENDOR">Vendor</option><option value="CUSTOMER">Customer</option><option value="BOTH">Both</option></select></label>
      <label className="field-label">Name<input className="plain-input" required maxLength={150} value={contactForm.name} onChange={event => setContactForm({ ...contactForm, name: event.target.value })} /></label>
      <label className="field-label">GSTIN (optional)<input className="plain-input" maxLength={15} value={contactForm.gstin} onChange={event => setContactForm({ ...contactForm, gstin: event.target.value.toUpperCase() })} /></label>
      <label className="field-label">Email<input className="plain-input" type="email" value={contactForm.email} onChange={event => setContactForm({ ...contactForm, email: event.target.value })} /></label>
      <label className="field-label">Phone<input className="plain-input" maxLength={40} value={contactForm.phone} onChange={event => setContactForm({ ...contactForm, phone: event.target.value })} /></label>
      <label className="field-label">Notes<textarea className="plain-input" rows={2} maxLength={500} value={contactForm.notes} onChange={event => setContactForm({ ...contactForm, notes: event.target.value })} /></label>
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setContactDialog(null)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save contact'}</button></div>
    </form></Modal>}
  </>

  if (section === 'budgets') return <>
    <section className="panel">
      <div className="panel-heading"><div><h3>Monthly budgets</h3><p>Compare planned category spending with recorded expenses.</p></div><div style={{ display: 'flex', gap: 8 }}><input className="plain-input" type="month" value={period} onChange={event => setPeriod(event.target.value)} /><button className="primary-button" onClick={() => openBudget()}><Plus size={16} /> Add budget</button></div></div>
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(2,1fr)' }}><div className="stat-card"><div className="stat-top">Planned</div><div className="stat-value">{money(budgets.totalBudget)}</div></div><div className="stat-card"><div className="stat-top">Actual expenses</div><div className="stat-value">{money(budgets.totalActual)}</div></div></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Budget</th><th>Category</th><th>Monthly limit</th><th>Spent</th><th>Remaining</th><th>Progress</th><th className="action-col">Action</th></tr></thead><tbody>
        {budgets.items.map(budget => <tr key={budget._id}><td><strong>{budget.name}</strong></td><td>{budget.category}</td><td>{money(budget.amount)}</td><td>{money(budget.actual)}</td><td style={{ color: budget.remaining < 0 ? '#cf3f4f' : '#0f8058' }}>{money(budget.remaining)}</td><td><div style={{ minWidth: 95 }}><div style={{ height: 7, background: '#e6eaf2', borderRadius: 8 }}><div style={{ height: 7, width: `${Math.min(100, Math.max(0, budget.utilization))}%`, background: budget.utilization > 100 ? '#cf3f4f' : '#1d63ed', borderRadius: 8 }} /></div><small>{budget.utilization}%</small></div></td><td><RowButtons onEdit={() => openBudget(budget)} onDelete={() => removeBudget(budget)} /></td></tr>)}
      </tbody></table>{!budgets.items.length && <div className="empty-state">No budgets for this month yet.</div>}</div>
    </section>
    {budgetDialog && <Modal title={budgetDialog.edit ? 'Edit monthly budget' : 'Add monthly budget'} onClose={() => setBudgetDialog(null)}><form onSubmit={saveBudget}>
      <label className="field-label">Budget name<input className="plain-input" required maxLength={120} value={budgetForm.name} onChange={event => setBudgetForm({ ...budgetForm, name: event.target.value })} /></label>
      <label className="field-label">Expense category<input className="plain-input" required maxLength={80} value={budgetForm.category} onChange={event => setBudgetForm({ ...budgetForm, category: event.target.value })} placeholder="e.g. Marketing" /></label>
      <label className="field-label">Month<input className="plain-input" type="month" required value={budgetForm.period} onChange={event => setBudgetForm({ ...budgetForm, period: event.target.value })} /></label>
      <label className="field-label">Budget limit (₹)<input className="plain-input" type="number" min="0.01" step="0.01" required value={budgetForm.amount} onChange={event => setBudgetForm({ ...budgetForm, amount: event.target.value })} /></label>
      <label className="field-label">Notes<textarea className="plain-input" rows={2} maxLength={500} value={budgetForm.notes} onChange={event => setBudgetForm({ ...budgetForm, notes: event.target.value })} /></label>
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setBudgetDialog(null)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save budget'}</button></div>
    </form></Modal>}
  </>

  if (section === 'recurring') return <>
    <section className="panel">
      <div className="panel-heading"><div><h3>Recurring transactions</h3><p>Schedules automatically create audited ledger entries when due. Schedules can be paused or resumed.</p></div><button className="primary-button" onClick={() => openRecurring()}><Plus size={16} /> Add schedule</button></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Entry</th><th>Type</th><th>Amount</th><th>Frequency</th><th>Next due</th><th>Created by</th><th>Status</th><th className="action-col">Action</th></tr></thead><tbody>
        {recurring.map(schedule => <tr key={schedule._id}><td><strong>{schedule.entry.title}</strong><small style={{ display: 'block', color: '#72819b' }}>{schedule.entry.category}</small></td><td>{schedule.entry.type}</td><td>{money(schedule.entry.amount)}</td><td>{schedule.frequency.toLowerCase()}</td><td>{fmtDate(schedule.nextDueDate)}</td><td>{schedule.createdBy?.name || '—'}</td><td>{schedule.isActive ? 'Active' : 'Paused'}</td><td><RowButtons extra={<button className="secondary-button" style={{ height: 32, padding: '0 12px', fontSize: 12 }} onClick={() => toggleRecurring(schedule)}>{schedule.isActive ? 'Pause' : 'Resume'}</button>} onEdit={() => openRecurring(schedule)} /></td></tr>)}
      </tbody></table>{!recurring.length && <div className="empty-state">No recurring schedules configured.</div>}</div>
    </section>
    {recurringDialog && <Modal title={recurringDialog.edit ? 'Edit recurring schedule' : 'Add recurring schedule'} subtitle="Generated entries are recorded in the ledger and audit history." onClose={() => setRecurringDialog(null)} wide><form onSubmit={saveRecurring}>
      <div className="form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
        <label className="field-label">Type<select className="plain-input" value={recurringForm.entry.type} onChange={event => setRecurringForm({ ...recurringForm, entry: { ...recurringForm.entry, type: event.target.value } })}><option value="EXPENSE">Expense</option><option value="INCOME">Income</option></select></label>
        <label className="field-label">Title<input className="plain-input" required value={recurringForm.entry.title} onChange={event => setRecurringForm({ ...recurringForm, entry: { ...recurringForm.entry, title: event.target.value } })} /></label>
        <label className="field-label">Category<input className="plain-input" required value={recurringForm.entry.category} onChange={event => setRecurringForm({ ...recurringForm, entry: { ...recurringForm.entry, category: event.target.value } })} /></label>
        <label className="field-label">Amount (₹)<input className="plain-input" type="number" min="0.01" step="0.01" required value={recurringForm.entry.amount} onChange={event => setRecurringForm({ ...recurringForm, entry: { ...recurringForm.entry, amount: event.target.value } })} /></label>
        <label className="field-label">Frequency<select className="plain-input" value={recurringForm.frequency} onChange={event => setRecurringForm({ ...recurringForm, frequency: event.target.value })}><option value="WEEKLY">Weekly</option><option value="MONTHLY">Monthly</option><option value="QUARTERLY">Quarterly</option><option value="YEARLY">Yearly</option></select></label>
        <label className="field-label">First / next due date<input className="plain-input" type="date" required value={recurringForm.nextDueDate} onChange={event => setRecurringForm({ ...recurringForm, nextDueDate: event.target.value, anchorDay: Number(event.target.value.slice(-2)) })} /></label>
        <label className="field-label">End date (optional)<input className="plain-input" type="date" value={recurringForm.endDate} onChange={event => setRecurringForm({ ...recurringForm, endDate: event.target.value })} /></label>
        <label className="field-label">Counterparty<input className="plain-input" value={recurringForm.entry.counterparty} onChange={event => setRecurringForm({ ...recurringForm, entry: { ...recurringForm.entry, counterparty: event.target.value } })} /></label>
        <label className="field-label">Invoice / bill number<input className="plain-input" maxLength={100} value={recurringForm.entry.invoiceNumber} onChange={event => setRecurringForm({ ...recurringForm, entry: { ...recurringForm.entry, invoiceNumber: event.target.value } })} /></label>
        <label className="field-label">GST treatment<select className="plain-input" value={recurringForm.entry.taxType} onChange={event => setRecurringForm({ ...recurringForm, entry: { ...recurringForm.entry, taxType: event.target.value, taxAmount: event.target.value === 'NONE' ? '0' : recurringForm.entry.taxAmount } })}><option value="NONE">No GST</option><option value="CGST_SGST">CGST + SGST</option><option value="IGST">IGST</option></select></label>
        <label className="field-label">GST rate (%)<input className="plain-input" type="number" min="0" max="100" step="0.01" value={recurringForm.entry.taxRate} onChange={event => setRecurringForm({ ...recurringForm, entry: { ...recurringForm.entry, taxRate: event.target.value } })} /></label>
        <label className="field-label">GST amount (₹)<input className="plain-input" type="number" min="0" step="0.01" value={recurringForm.entry.taxAmount} onChange={event => setRecurringForm({ ...recurringForm, entry: { ...recurringForm.entry, taxAmount: event.target.value } })} /></label>
      </div>
      {recurringDialog.edit && <label className="field-label" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><input type="checkbox" checked={recurringForm.isActive} onChange={event => setRecurringForm({ ...recurringForm, isActive: event.target.checked })} /> Schedule active</label>}
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setRecurringDialog(null)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save schedule'}</button></div>
    </form></Modal>}
  </>

  if (section === 'reports') return <div className="dashboard-grid">
    <section className="panel"><div className="panel-heading"><div><h3>Income & expense by category</h3><p>Based on the selected date range and type filters</p></div><button className="secondary-button" onClick={() => downloadCsv('finance-category-summary.csv', reports?.categorySummary || [])}><Download size={15} /> CSV</button></div>
      <div className="chart-wrap" style={{ height: 280 }}>{reports?.categorySummary?.length ? <ResponsiveContainer><BarChart data={reports.categorySummary}><CartesianGrid stroke="#e3ebf7" vertical={false} /><XAxis dataKey="category" tick={{ fontSize: 10 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip formatter={value => money(value)} /><Bar dataKey="total" name="Total">{reports.categorySummary.map((row, index) => <Cell key={`${row.type}-${row.category}`} fill={row.type === 'INCOME' ? '#0f9f6e' : COLORS[index % COLORS.length]} />)}</Bar></BarChart></ResponsiveContainer> : <div className="empty-state">No category totals for this period.</div>}</div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Type</th><th>Category</th><th>Entries</th><th>Total</th><th>Recorded tax</th></tr></thead><tbody>{(reports?.categorySummary || []).map(row => <tr key={`${row.type}-${row.category}`}><td>{row.type}</td><td>{row.category}</td><td>{row.count}</td><td>{money(row.total)}</td><td>{money(row.tax)}</td></tr>)}</tbody></table></div>
    </section>
    <section className="panel"><div className="panel-heading"><div><h3>Partner activity</h3><p>Amounts entered by each Super Admin account, split by income and expense</p></div><button className="secondary-button" onClick={() => downloadCsv('finance-partner-summary.csv', reports?.partnerSummary || [])}><Download size={15} /> CSV</button></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Partner</th><th>Email</th><th>Type</th><th>Entries</th><th>Total entered</th></tr></thead><tbody>{(reports?.partnerSummary || []).map(row => <tr key={`${row.userId}-${row.type}`}><td>{row.partner}</td><td>{row.email || 'Former account'}</td><td>{row.type}</td><td>{row.entries}</td><td>{money(row.total)}</td></tr>)}</tbody></table>{!reports?.partnerSummary?.length && <div className="empty-state">No partner activity for this period.</div>}</div>
    </section>
    <section className="panel"><div className="panel-heading"><div><h3>Recorded GST summary</h3><p>Calculated from tax amounts entered in the ledger; verify values with your accountant before filing.</p></div><button className="secondary-button" onClick={() => downloadCsv('finance-gst-summary.csv', reports?.gstSummary || [])}><Download size={15} /> CSV</button></div>
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}><div className="stat-card"><div className="stat-top">Output tax recorded</div><div className="stat-value">{money(reports?.gstTotals?.outputTax)}</div></div><div className="stat-card"><div className="stat-top">Input credit recorded</div><div className="stat-value">{money(reports?.gstTotals?.inputCredit)}</div></div><div className="stat-card"><div className="stat-top">Estimated net payable</div><div className="stat-value">{money(reports?.gstTotals?.estimatedNetPayable)}</div></div></div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Type</th><th>Treatment</th><th>Taxable amount</th><th>Tax recorded</th><th>Entries</th></tr></thead><tbody>{(reports?.gstSummary || []).map(row => <tr key={`${row.type}-${row.treatment}`}><td>{row.type}</td><td>{row.treatment}</td><td>{money(row.taxableAmount)}</td><td>{money(row.taxAmount)}</td><td>{row.entries}</td></tr>)}</tbody></table></div>
    </section>
  </div>

  if (section === 'accounting') return <section className="panel">
    <div className="panel-heading"><div><h3>Double-entry trial balance</h3><p>Each finance entry posts balanced debits and credits. Edits and deletions append reversal postings rather than erasing prior journal activity.</p></div><button className="secondary-button" onClick={() => downloadCsv('finance-trial-balance.csv', trialBalance?.accounts || [])}><Download size={15} /> Export CSV</button></div>
    <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}><div className="stat-card"><div className="stat-top">Total debits</div><div className="stat-value">{money(trialBalance?.totals?.debit)}</div></div><div className="stat-card"><div className="stat-top">Total credits</div><div className="stat-value">{money(trialBalance?.totals?.credit)}</div></div><div className="stat-card"><div className="stat-top">Status</div><div className="stat-value" style={{ color: trialBalance?.totals?.balanced ? '#0f8058' : '#cf3f4f' }}>{trialBalance?.totals ? (trialBalance.totals.balanced ? 'Balanced' : 'Out of balance') : 'Loading…'}</div></div></div>
    <div className="table-scroll"><table className="data-table"><thead><tr><th>Account code</th><th>Account</th><th>Debit</th><th>Credit</th><th>Net balance (debit − credit)</th></tr></thead><tbody>{(trialBalance?.accounts || []).map(row => <tr key={row.code}><td>{row.code}</td><td>{row.account}</td><td>{money(row.debit)}</td><td>{money(row.credit)}</td><td>{money(row.balance)}</td></tr>)}</tbody></table>{trialBalance && !trialBalance.accounts.length && <div className="empty-state">No journal entries for this period.</div>}</div>
  </section>

  return null
}
