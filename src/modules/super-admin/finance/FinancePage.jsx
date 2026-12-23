import { useCallback, useEffect, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Download, History, Plus, Search } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, fmtDate, fmtDateTime, money, Modal, OkBox, Pager, RowButtons } from '../../../components/common/ui'
import { api, downloadFile } from '../../../api/client'
import { useConfirm } from '../../../components/common/ConfirmProvider'
import FinanceOperationsPanel from './FinanceOperationsPanel'

const blankForm = () => {
  const today = new Date()
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset())
  return { type: 'INCOME', title: '', category: '', amount: '', date: today.toISOString().slice(0, 10), paymentMethod: '', reference: '', description: '', counterparty: '', counterpartyGstin: '', invoiceNumber: '', taxRate: '0', taxAmount: '0', taxType: 'NONE', settlementAccount: 'BANK' }
}
const queryString = values => {
  const params = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => { if (value !== '' && value != null) params.set(key, value) })
  return params.toString()
}
const locationLabel = location => [location?.city, location?.region, location?.country].filter(Boolean).join(', ') || 'Not available'

export default function FinancePage() {
  const confirm = useConfirm()
  const [tab, setTab] = useState('ledger')
  const [rows, setRows] = useState([]), [auditRows, setAuditRows] = useState([])
  const [counterparties, setCounterparties] = useState([])
  const [ledgerPage, setLedgerPage] = useState(1), [auditPage, setAuditPage] = useState(1)
  const [ledgerPagination, setLedgerPagination] = useState(null), [auditPagination, setAuditPagination] = useState(null)
  const [totals, setTotals] = useState({ income: 0, expense: 0, net: 0 }), [monthly, setMonthly] = useState([])
  const [search, setSearch] = useState(''), [typeFilter, setTypeFilter] = useState(''), [from, setFrom] = useState(''), [to, setTo] = useState('')
  const [actionFilter, setActionFilter] = useState('')
  const [dialog, setDialog] = useState(null), [form, setForm] = useState(blankForm())
  const [error, setError] = useState(''), [success, setSuccess] = useState(''), [busy, setBusy] = useState(false), [refresh, setRefresh] = useState(0)
  const notifyError = useCallback(message => setError(message), [])
  const notifySuccess = useCallback(message => { setError(''); setSuccess(message) }, [])
  const refreshData = useCallback(() => setRefresh(value => value + 1), [])

  const filters = { search, type: typeFilter, from, to }
  useEffect(() => {
    api('/admin/finance/counterparties').then(result => setCounterparties(result.data.items)).catch(e => setError(e.message))
  }, [refresh])
  const loadLedger = useCallback(async () => {
    try {
      const result = await api(`/admin/finance?${queryString({ ...filters, page: ledgerPage, limit: 20 })}`)
      setRows(result.data.items)
      setLedgerPagination(result.data.pagination)
      setTotals(result.data.totals)
      setMonthly(result.data.monthlySummary)
      setError('')
    } catch (e) { setError(e.message) }
  }, [search, typeFilter, from, to, ledgerPage, refresh])

  const loadAudit = useCallback(async () => {
    try {
      const result = await api(`/admin/finance/audit?${queryString({ ...filters, action: actionFilter, page: auditPage, limit: 20 })}`)
      setAuditRows(result.data.items)
      setAuditPagination(result.data.pagination)
      setError('')
    } catch (e) { setError(e.message) }
  }, [search, typeFilter, from, to, actionFilter, auditPage, refresh])

  useEffect(() => { const timer = setTimeout(loadLedger, 250); return () => clearTimeout(timer) }, [loadLedger])
  useEffect(() => { if (tab === 'history') { const timer = setTimeout(loadAudit, 250); return () => clearTimeout(timer) } }, [tab, loadAudit])

  const openCreate = () => { setError(''); setForm(blankForm()); setDialog({}) }
  const openEdit = entry => {
    setError('')
    setForm({
      type: entry.type, title: entry.title, category: entry.category, amount: String(entry.amount),
      date: new Date(entry.date).toISOString().slice(0, 10), paymentMethod: entry.paymentMethod || '',
      reference: entry.reference || '', description: entry.description || '', counterparty: entry.counterparty || '',
      counterpartyGstin: entry.counterpartyGstin || '', invoiceNumber: entry.invoiceNumber || '',
      taxRate: String(entry.taxRate || 0), taxAmount: String(entry.taxAmount || 0),
      taxType: entry.taxType || 'NONE', settlementAccount: entry.settlementAccount || 'BANK',
    })
    setDialog({ edit: entry })
  }
  const save = async event => {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      await api(dialog.edit ? `/admin/finance/${dialog.edit._id}` : '/admin/finance', {
        method: dialog.edit ? 'PATCH' : 'POST',
        body: { ...form, amount: Number(form.amount), taxRate: Number(form.taxRate), taxAmount: Number(form.taxAmount) },
      })
      setDialog(null); setSuccess(dialog.edit ? 'Entry updated. The change was recorded in history.' : 'Entry added.')
      setRefresh(value => value + 1)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const remove = async entry => {
    if (!(await confirm(`Move "${entry.title}" to deleted records? It will remain in the audit history.`, { title: 'Delete finance entry', confirmLabel: 'Delete entry', destructive: true }))) return
    try {
      await api(`/admin/finance/${entry._id}`, { method: 'DELETE' })
      setSuccess('Entry deleted. Its record and audit history have been retained.')
      setRefresh(value => value + 1)
    } catch (e) { setError(e.message) }
  }
  const exportRows = async history => {
    try {
      const path = history ? '/admin/finance/audit/export.csv' : '/admin/finance/export.csv'
      await downloadFile(`${path}?${queryString({ ...filters, ...(history ? { action: actionFilter } : {}) })}`, history ? 'finance-change-history.csv' : 'income-expenses.csv')
    } catch (e) { setError(e.message) }
  }

  const filterControls = <div className="list-toolbar" style={{ flexWrap: 'wrap' }}>
    {tab !== 'accounting' &&     <div className="search-box list-search"><Search size={16} /><input placeholder={tab === 'ledger' ? 'Search title, category, reference…' : tab === 'history' ? 'Search actor, IP or entry…' : 'Search title, category, vendor…'} value={search} onChange={e => { setSearch(e.target.value); setLedgerPage(1); setAuditPage(1) }} /></div>}
    {tab !== 'accounting' && <select className="plain-input" style={{ width: 160 }} value={typeFilter} onChange={e => setTypeFilter(e.target.value)}><option value="">All types</option><option value="INCOME">Income</option><option value="EXPENSE">Expense</option></select>}
    {tab === 'history' && <select className="plain-input" style={{ width: 160 }} value={actionFilter} onChange={e => { setActionFilter(e.target.value); setAuditPage(1) }}><option value="">All changes</option><option value="CREATE">Added</option><option value="UPDATE">Updated</option><option value="DELETE">Deleted</option></select>}
    <label className="field-label" style={{ margin: 0 }}>From<input className="plain-input" type="date" value={from} onChange={e => { setFrom(e.target.value); setLedgerPage(1); setAuditPage(1) }} /></label>
    <label className="field-label" style={{ margin: 0 }}>To<input className="plain-input" type="date" value={to} onChange={e => { setTo(e.target.value); setLedgerPage(1); setAuditPage(1) }} /></label>
  </div>

  return <>
    <PageHeader title="Income & expenses" description="Company-wide finance ledger for the Super Admin team. Add separate partner logins under Admin users; each change is recorded against its account with available network location details." action={<>
      {['ledger', 'history'].includes(tab) && <button className="secondary-button" onClick={() => exportRows(tab === 'history')}><Download size={16} /> Export CSV</button>}
      {tab === 'ledger' && <button className="primary-button" onClick={openCreate}><Plus size={17} /> Add entry</button>}
    </>} />
    <OkBox msg={success} /><ErrorBox msg={error} />
    <div className="panel" style={{ marginBottom: 18 }}>
      <div className="list-toolbar" style={{ marginBottom: 0, overflowX: 'auto', flexWrap: 'nowrap' }}>
        {[
          ['ledger', 'Ledger'], ['contacts', 'Vendors / customers'], ['budgets', 'Budgets'], ['recurring', 'Recurring'],
          ['reports', 'Reports'], ['accounting', 'Double-entry'], ['history', 'Change history'],
        ].map(([key, title]) => <button key={key} className={tab === key ? 'primary-button' : 'secondary-button'} onClick={() => setTab(key)}>
          {key === 'history' && <History size={16} />}{title}
        </button>)}
      </div>
    </div>

    {['ledger', 'history', 'reports', 'accounting'].includes(tab) && <section className="panel listing-panel" style={{ marginBottom: 18 }}>
      {filterControls}
    </section>}

    {tab === 'ledger' ? <>
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginBottom: 18 }}>
        {[['Total income', totals.income, '#0f9f6e'], ['Total expenses', totals.expense, '#cf3f4f'], ['Net balance', totals.net, totals.net < 0 ? '#cf3f4f' : '#1d63ed']].map(([title, amount, color]) =>
          <div className="stat-card" key={title}><div className="stat-top">{title}</div><div className="stat-value" style={{ color }}>{money(amount)}</div></div>)}
      </div>
      <section className="panel" style={{ marginBottom: 18 }}>
        <div className="panel-heading"><div><h3>Monthly cash flow</h3><p>Income compared with expenses for the selected period; defaults to the last 12 months</p></div></div>
        <div className="chart-wrap" style={{ height: 280 }}>
          <ResponsiveContainer><BarChart data={monthly}><CartesianGrid stroke="#e3ebf7" vertical={false} /><XAxis dataKey="month" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip formatter={value => money(value)} /><Legend /><Bar dataKey="income" name="Income" fill="#0f9f6e" radius={[5, 5, 0, 0]} /><Bar dataKey="expense" name="Expenses" fill="#e05260" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer>
        </div>
      </section>
    </> : tab === 'history' ? <section className="panel" style={{ marginBottom: 18 }}>
      <div className="panel-heading"><div><h3>Audit trail</h3><p>Each addition, edit, and deletion is retained with the actor account, timestamp, IP, and location when provided by Cloudflare. IP and location capture applies to changes made after this update; previous history is not backfilled.</p></div></div>
    </section> : null}

    {['ledger', 'history'].includes(tab) ? <section className="panel listing-panel">
      {tab === 'ledger' ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Date</th><th>Type</th><th>Description</th><th>Category</th><th>Counterparty</th><th>Amount</th><th>Entered by</th><th className="action-col">Action</th></tr></thead>
          <tbody>{rows.map(entry => <tr key={entry._id}><td>{fmtDate(entry.date)}</td><td><span className="plan-tag" style={{ background: entry.type === 'INCOME' ? '#e4f7ef' : '#fff0f0', color: entry.type === 'INCOME' ? '#0f8058' : '#c33b48' }}>{entry.type}</span></td><td><strong>{entry.title}</strong>{(entry.invoiceNumber || entry.reference) && <small style={{ display: 'block', color: '#72819b' }}>{entry.invoiceNumber ? `Invoice: ${entry.invoiceNumber}` : `Ref: ${entry.reference}`}</small>}{entry.taxAmount > 0 && <small style={{ display: 'block', color: '#72819b' }}>GST {entry.taxRate}% · {money(entry.taxAmount)}</small>}</td><td>{entry.category}</td><td>{entry.counterparty || '—'}</td><td style={{ fontWeight: 700, color: entry.type === 'INCOME' ? '#0f9f6e' : '#cf3f4f' }}>{money(entry.amount)}</td><td>{entry.createdBy?.name || entry.createdBy?.email || '—'}</td><td><RowButtons onEdit={() => openEdit(entry)} onDelete={() => remove(entry)} /></td></tr>)}</tbody>
        </table>{!rows.length && <div className="empty-state">No income or expense entries found.</div>}</div> :
        <div className="table-scroll"><table className="data-table"><thead><tr><th>When</th><th>Change</th><th>Entry</th><th>Changed by</th><th>IP address</th><th>Location</th><th>Details</th></tr></thead>
          <tbody>{auditRows.map(event => {
            const snapshot = event.after || event.before || {}
            const title = snapshot.title || snapshot.name || snapshot.entry?.title || 'Entry'
            const amount = snapshot.amount ?? snapshot.entry?.amount
            return <tr key={event._id}><td>{fmtDateTime(event.occurredAt)}</td><td><span className="plan-tag standard">{event.action}</span></td><td><strong>{title}</strong><small style={{ display: 'block', color: '#72819b' }}>{event.entryType}{amount != null ? ` · ${money(amount)}` : ''}</small></td><td>{event.actor?.name || '—'}<small style={{ display: 'block', color: '#72819b' }}>{event.actor?.email}</small></td><td>{event.ip || 'Unavailable'}</td><td>{locationLabel(event.location)}</td><td><details><summary style={{ cursor: 'pointer' }}>View</summary><pre style={{ whiteSpace: 'pre-wrap', maxWidth: 360, fontSize: 11 }}>{JSON.stringify({ before: event.before, after: event.after }, null, 2)}</pre></details></td></tr>
          })}</tbody>
        </table>{!auditRows.length && <div className="empty-state">No changes found.</div>}</div>}
      <Pager pagination={tab === 'ledger' ? ledgerPagination : auditPagination} onPage={tab === 'ledger' ? setLedgerPage : setAuditPage} />
    </section> : <FinanceOperationsPanel
      section={tab} filters={filters} refresh={refresh}
      onChanged={refreshData} onError={notifyError} onSuccess={notifySuccess}
    />}

    {dialog && <Modal title={dialog.edit ? 'Edit finance entry' : 'Add finance entry'} subtitle="Changes are recorded in the audit history." onClose={() => setDialog(null)} wide><form onSubmit={save}>
      <div className="form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
        <label className="field-label">Type<select className="plain-input" required value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}><option value="INCOME">Income</option><option value="EXPENSE">Expense</option></select></label>
        <label className="field-label">Date<input className="plain-input" type="date" required value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></label>
        <label className="field-label">Title<input className="plain-input" required maxLength={150} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Software subscription" /></label>
        <label className="field-label">Category<input className="plain-input" required maxLength={80} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="e.g. Marketing" /></label>
        <label className="field-label">Amount (₹)<input className="plain-input" type="number" min="0.01" step="0.01" required value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} /></label>
        <label className="field-label">Counterparty (vendor / customer)<input className="plain-input" list="finance-counterparty-list" maxLength={150} value={form.counterparty} onChange={e => { const contact = counterparties.find(item => item.name === e.target.value); setForm({ ...form, counterparty: e.target.value, counterpartyGstin: contact?.gstin || form.counterpartyGstin }) }} /><datalist id="finance-counterparty-list">{counterparties.map(contact => <option key={contact._id} value={contact.name}>{contact.type.toLowerCase()}</option>)}</datalist></label>
        <label className="field-label">Counterparty GSTIN<input className="plain-input" maxLength={15} value={form.counterpartyGstin} onChange={e => setForm({ ...form, counterpartyGstin: e.target.value.toUpperCase() })} /></label>
        <label className="field-label">Invoice / bill number<input className="plain-input" maxLength={100} value={form.invoiceNumber} onChange={e => setForm({ ...form, invoiceNumber: e.target.value })} /></label>
        <label className="field-label">GST treatment<select className="plain-input" value={form.taxType} onChange={e => setForm({ ...form, taxType: e.target.value, taxAmount: e.target.value === 'NONE' ? '0' : form.taxAmount })}><option value="NONE">No GST recorded</option><option value="CGST_SGST">CGST + SGST</option><option value="IGST">IGST</option></select></label>
        <label className="field-label">GST rate (%)<input className="plain-input" type="number" min="0" max="100" step="0.01" value={form.taxRate} onChange={e => setForm({ ...form, taxRate: e.target.value })} /></label>
        <label className="field-label">GST amount included in total (₹)<input className="plain-input" type="number" min="0" step="0.01" value={form.taxAmount} onChange={e => setForm({ ...form, taxAmount: e.target.value })} /></label>
        <label className="field-label">Settlement account<select className="plain-input" value={form.settlementAccount} onChange={e => setForm({ ...form, settlementAccount: e.target.value })}><option value="BANK">Bank</option><option value="CASH">Cash</option><option value="UPI">UPI clearing</option><option value="CARD">Card</option><option value="OTHER">Other</option></select></label>
        <label className="field-label">Payment method<input className="plain-input" maxLength={60} value={form.paymentMethod} onChange={e => setForm({ ...form, paymentMethod: e.target.value })} placeholder="Cash, bank transfer, UPI…" /></label>
        <label className="field-label">Reference<input className="plain-input" maxLength={100} value={form.reference} onChange={e => setForm({ ...form, reference: e.target.value })} /></label>
        <label className="field-label" style={{ gridColumn: '1 / -1' }}>Notes<textarea className="plain-input" maxLength={2000} rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
      </div>
      <p style={{ fontSize: 12, color: '#72819b' }}>GST amounts are recorded as entered and are not tax advice or an automatic filing calculation. Tax amount must be part of the total transaction amount.</p>
      <ErrorBox msg={error} /><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDialog(null)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save entry'}</button></div>
    </form></Modal>}
  </>
}
