import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../../api/client'

export function Modal({ title, subtitle, onClose, children, wide }) {
  const tenant = useTenant()
  const branding = tenant?.branding || {}
  const modalStyle = {
    '--school-modal-background': branding.modalBackgroundColor || '#ffffff',
    '--school-modal-text': branding.modalTextColor || '#0f1e3d',
    '--school-modal-button': branding.modalButtonColor || branding.buttonColor || '#1d63ed',
  }
  useEffect(() => { const h = e => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h) }, [onClose])
  return createPortal(<div className="modal-backdrop" style={modalStyle} onMouseDown={e => e.target === e.currentTarget && onClose()}>
    <div className="modal-card" style={{ ...(wide ? { width: 'min(760px,100%)' } : {}), background: branding.modalBackgroundColor || '#fff', color: branding.modalTextColor || '#0f1e3d' }}>
      <div className="modal-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button type="button" className="icon-button" onClick={onClose}><X size={19} /></button></div>
      <div className="modal-content">{children}</div>
    </div></div>, document.body)
}
export const ErrorBox = ({ msg }) => msg ? <div className="form-error">{msg}</div> : null
export const OkBox = ({ msg }) => msg ? <div className="inline-success">{msg}</div> : null

export function Pager({ pagination, onPage }) {
  if (!pagination || pagination.pages <= 1) return pagination ? <div className="table-pagination"><span>{pagination.total} record(s)</span></div> : null
  const { page, pages, total } = pagination
  return <div className="table-pagination"><span>{total} record(s) · page {page} of {pages}</span>
    <div><button disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</button><button className="current-page">{page}</button><button disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button></div></div>
}

export const RowButtons = ({ onEdit, onDelete, extra }) => <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
  {extra}
  {onEdit && <button className="secondary-button" style={{ height: 32, padding: '0 12px', fontSize: 12 }} onClick={onEdit}>Edit</button>}
  {onDelete && <button className="secondary-button" style={{ height: 32, padding: '0 12px', fontSize: 12, color: '#c53030', borderColor: '#f3c4c4' }} onClick={onDelete}>Delete</button>}
</div>

// Cached "what can my role do" for the school portal.
let tenantCache = null, tenantPromise = null
let tenantVersion = 0
export const fetchTenant = () => {
  if (!tenantPromise) {
    const version = tenantVersion
    tenantPromise = api('/school/tenant')
      .then(r => {
        if (version !== tenantVersion) return null
        tenantCache = r.data
        return r.data
      })
      .finally(() => {
        if (version === tenantVersion) tenantPromise = null
      })
  }
  return tenantPromise
}
export function useTenant() {
  const [t, setT] = useState(tenantCache)
  useEffect(() => {
    let active = true
    const load = () => fetchTenant()
      .then(data => {
        if (!data) return
        if (active) setT(data)
        window.dispatchEvent(new CustomEvent('school-tenant-updated', { detail: data }))
      })
      .catch(error => {
        if (!tenantCache) tenantCache = { modules: [], permissions: {} }
        if (active) setT(tenantCache)
        console.error('Could not refresh school module access.', error)
      })
    const update = event => { if (active) setT(event.detail) }
    const refreshWhenVisible = () => { if (!document.hidden) load() }
    if (tenantCache) setT(tenantCache)
    else load()
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    window.addEventListener('school-tenant-updated', update)
    return () => {
      active = false
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
      window.removeEventListener('school-tenant-updated', update)
    }
  }, [])
  return t
}
export const resetTenantCache = () => { tenantVersion += 1; tenantCache = null; tenantPromise = null }
const ACRONYMS = /\b(ai|tc|ncc|nss|sms|otp|upi|id|pdf|ptm)\b/g
export const humanize = k => {
  const words = /^[A-Z0-9_]+$/.test(k) ? k.toLowerCase().replace(/_/g, ' ') : k.replace(/([A-Z])/g, ' $1').replace(/[-_]/g, ' ')   // ACADEMIC_YEAR -> academic year, adminNo -> admin No
  return words.replace(/^./, c => c.toUpperCase()).replace(/ [iI]d$/, '').replace(ACRONYMS, m => m.toUpperCase())   // TC_ISSUED -> TC issued, AI_ASSISTANT -> AI assistant
}
// Stored codes such as TC_ISSUED / SCHOOL_ADMIN / HALF_DAY are shown as words ("TC issued"). Plain values are left alone.
export const label = v => typeof v === 'string' && /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(v) ? humanize(v) : v
export const fmtVal = v => v === true ? 'Yes' : v === false ? 'No' : Array.isArray(v) ? `${v.length} item(s)` : (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) ? v.slice(0, 10) : (v == null || v === '' ? '—' : label(v))
export const money = n => '₹' + Number(n || 0).toLocaleString('en-IN')

// ---- shared formatting helpers (dashboards, subscriptions)
export const compactMoney = n => { n = Number(n || 0); const a = Math.abs(n); if (a >= 1e7) return '₹' + (n / 1e7).toFixed(2) + ' Cr'; if (a >= 1e5) return '₹' + (n / 1e5).toFixed(2) + 'L'; if (a >= 1e3) return '₹' + (n / 1e3).toFixed(1) + 'K'; return '₹' + Math.round(n) }
export const fmtDate = v => v ? new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
export const fmtDateTime = v => v ? new Date(v).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const monthLabel = ym => MONTHS[Number(String(ym).slice(5, 7)) - 1] || ym   // "2026-12" -> "Dec"
export const timeAgo = v => {
  const s = Math.max(0, (Date.now() - new Date(v).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} hour(s) ago`
  if (s < 86400 * 2) return 'Yesterday'
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} days ago`
  return fmtDate(v)
}
export const initials = name => String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase()
export function downloadCsv(name, rows) {
  if (!rows?.length) return
  const keys = Object.keys(rows[0])
  const body = [keys.join(','), ...rows.map(r => keys.map(k => `"${String(r[k] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n')
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv' })); a.download = name; a.click(); URL.revokeObjectURL(a.href)
}

const escapeHtml = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function downloadTableExcel(name, title, headers, rows) {
  const safeHeaders = headers?.length ? headers : []
  const safeRows = rows?.length ? rows : [[]]
  const table = `<table border="1"><thead><tr>${safeHeaders.map(header => `<th>${escapeHtml(header)}</th>`).join('')}</tr></thead><tbody>${safeRows.map(row => `<tr>${safeHeaders.map((_, index) => `<td>${escapeHtml(row[index])}</td>`).join('')}</tr>`).join('')}</tbody></table>`
  const html = `<html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head><body>${table}</body></html>`
  const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = name.endsWith('.xls') ? name : `${name}.xls`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function downloadTablePdf(title, headers, rows) {
  const popup = window.open('', '_blank')
  if (!popup) return
  const safeHeaders = headers?.length ? headers : []
  const safeRows = rows?.length ? rows : [[]]
  popup.document.write(`<html><head><title>${escapeHtml(title)}</title><style>@page{margin:12mm}body{font-family:Arial,sans-serif;color:#172033}h1{font-size:18px;margin:0 0 14px}table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #aab4c3;padding:6px;text-align:left}th{background:#eef3fa}tr:nth-child(even){background:#fafbfc}</style></head><body><h1>${escapeHtml(title)}</h1><table><thead><tr>${safeHeaders.map(header => `<th>${escapeHtml(header)}</th>`).join('')}</tr></thead><tbody>${safeRows.map(row => `<tr>${safeHeaders.map((_, index) => `<td>${escapeHtml(row[index])}</td>`).join('')}</tr>`).join('')}</tbody></table><script>window.onload=()=>{window.print()}<\/script></body></html>`)
  popup.document.close()
}

const exportExcludedLabel = value => /(photo|image|picture|certificate|gallery|document|attachment|upload|signature|logo|media|file|scan|action)/i.test(String(value || ''))

export function downloadVisibleTableExcel(title) {
  const table = document.querySelector('.data-table')
  if (!table) return
  const headerCells = [...table.querySelectorAll('thead th')]
  const includedIndexes = headerCells.map((th, index) => ({ th, index })).filter(({ th }) => !exportExcludedLabel(th.innerText)).map(({ index }) => index)
  if (!includedIndexes.length) return
  const headers = includedIndexes.map(index => headerCells[index].innerText.trim())
  const rows = [...table.querySelectorAll('tbody tr')].map(tr => {
    const cells = [...tr.querySelectorAll('th,td')]
    return includedIndexes.map(index => cells[index]?.innerText.trim() || '')
  })
  downloadTableExcel(`${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'report'}.xls`, title, headers, rows)
}

export function downloadVisibleTablePdf(title) {
  const table = document.querySelector('.data-table')
  if (!table) return
  const headerCells = [...table.querySelectorAll('thead th')]
  const includedIndexes = headerCells.map((th, index) => ({ th, index })).filter(({ th }) => !exportExcludedLabel(th.innerText)).map(({ index }) => index)
  if (!includedIndexes.length) return
  const headers = includedIndexes.map(index => headerCells[index].innerText.trim())
  const rows = [...table.querySelectorAll('tbody tr')].map(tr => {
    const cells = [...tr.querySelectorAll('th,td')]
    return includedIndexes.map(index => cells[index]?.innerText.trim() || '')
  })
  downloadTablePdf(title, headers, rows)
}
// "+12.8%" / "-3.1%" / "New" (no previous data) trend chip used by the dashboard stat cards
export function Trend({ change }) {
  if (change == null) return <span style={{ color: '#9aa6bd', fontWeight: 600 }}>No prior data</span>
  const up = change >= 0
  return <span className={up ? 'trend-up' : 'trend-down'}>{up ? '▲' : '▼'} {Math.abs(change)}%</span>
}

// ---- permissions for the school portal: what the logged-in user may do inside one module (View / Create / Edit / Delete).
// The Super Admin decides this for School Admins, the School Admin for teachers. The server enforces it too; this hides the buttons.
export function usePerm(module) {
  const tenant = useTenant()
  const list = tenant?.permissions?.[module]
  return { loaded: !!tenant?.permissions, can: a => !!list?.includes(a) }
}
export const NoAccess = ({ what = 'this page' }) => <div className="empty-state" style={{ padding: '56px 20px' }}>
  <strong style={{ display: 'block', fontSize: 15, marginBottom: 6 }}>You do not have access to {what}</strong>
  Ask the person who manages your login to tick “View” for it under User roles.</div>
