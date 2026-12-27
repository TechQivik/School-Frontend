import { useCallback, useEffect, useMemo, useState } from 'react'
import { FileSpreadsheet, FileText, Plus, Search, Upload } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import FormFields from '../../components/common/FormFields'
import { ErrorBox, Modal, NoAccess, OkBox, Pager, RowButtons, downloadTableExcel, downloadTablePdf, fmtVal, humanize, label, useTenant } from '../../components/common/ui'
import { useConfirm } from '../../components/common/ConfirmProvider'
import { REF_SOURCES } from './moduleConfig'
import { fmtTime, normText } from '../../utils/format'
import { api } from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import PushStatus from './PushStatus'
import { isSchoolAdminRole } from '../../utils/roles'
import LowStockPanel from './LowStockPanel'
import BulkImportPanel from './BulkImportPanel'
import LeaveDuplicateSettings from './LeaveDuplicateSettings'

const allFields = fs => fs.flatMap(f => f[2] === 'lines' ? [f, ...f[3]] : [f])
const btn = { height: 32, padding: '0 12px', fontSize: 12 }
const BULK_IMPORT_KEYS = new Set(['students', 'teachers', 'parents', 'classes', 'subjects', 'admissions', 'exams', 'fee-structures', 'fee-invoices', 'transport', 'inventory', 'extra-curricular', 'events'])
const examClassIds = exam => (exam.classIds?.length ? exam.classIds : exam.classId ? [exam.classId] : []).map(value => String(value?._id || value))
const examDate = value => String(value || '').slice(0, 10)
const examDateConflict = (values, exams, currentId) => {
  const classes = (values.classIds?.length ? values.classIds : values.classId ? [values.classId] : []).map(value => String(value?._id || value))
  if (!classes.length) return ''
  const chosenDates = [values.startDate, values.endDate, ...(values.schedule || []).map(row => row.date)].filter(Boolean).map(examDate)
  const start = examDate(values.startDate), end = examDate(values.endDate)
  const conflict = exams.find(exam => {
    if (String(exam._id) === String(currentId)) return false
    if (!classes.some(id => examClassIds(exam).includes(id))) return false
    const existingStart = examDate(exam.startDate), existingEnd = examDate(exam.endDate)
    const existingDates = (exam.schedule || []).map(row => examDate(row.date)).filter(Boolean)
    const dateMatches = chosenDates.some(date => (existingStart && existingEnd && date >= existingStart && date <= existingEnd) || existingDates.includes(date))
    const rangesOverlap = start && end && existingStart && existingEnd && start <= existingEnd && end >= existingStart
    return dateMatches || rangesOverlap
  })
  return conflict ? `This class already has an examination scheduled on or during ${conflict.name}. Choose different dates.` : ''
}

export default function ModulePage({ cfg }) {
  const confirm = useConfirm()
  const { user } = useAuth()
  useEffect(() => {   // sheet 27 Dec #62: opening Notifications clears the bell for this login
    if (cfg.key !== 'notifications') return
    api('/school/notifications/read-all', { method: 'PATCH' }).then(() => window.dispatchEvent(new Event('tq-notifications-read'))).catch(() => {})
  }, [cfg.key])
  const isAdmin = isSchoolAdminRole(user)
  const accessRole = user?.permissionRole || user?.role
  const tenant = useTenant()
  const perms = tenant?.permissions?.[cfg.module] || []
  const can = a => perms.includes(a)   // the same rule for every role: only what was ticked under User roles
  const [items, setItems] = useState([]), [pagination, setPagination] = useState(null), [page, setPage] = useState(1), [q, setQ] = useState('')
  const [err, setErr] = useState(''), [ok, setOk] = useState(''), [branches, setBranches] = useState([]), [lookups, setLookups] = useState({})
  const [filters, setFilters] = useState({})
  const [dlg, setDlg] = useState(null) // { mode: create | edit | action | header, item?, action?, header?, title }
  const [form, setForm] = useState({}), [formErr, setFormErr] = useState(''), [busy, setBusy] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [examRows, setExamRows] = useState([])

  const refSources = useMemo(() => [...new Set([...[...allFields(cfg.fields), ...(cfg.actions || []).flatMap(a => allFields(a.fields || [])), ...(cfg.headerActions || []).flatMap(h => allFields(h.fields || []))].filter(f => ['ref', 'multiRef', 'uniqueRef'].includes(f[2])).map(f => f[3]), ...(cfg.filters || []).filter(f => f[2] === 'ref').map(f => f[3]), ...(cfg.lookups || [])])], [cfg])
  useEffect(() => { setPage(1); setQ(''); setFilters({}); setItems([]); setErr(''); setOk(''); setDlg(null); setBulkOpen(false) }, [cfg.path])
  useEffect(() => {
    let live = true
    const loadLookup = async source => {
      try {
        const path = REF_SOURCES[source].path
        const first = await api(path)
        const items = [...first.data.items]
        const pages = first.data.pagination?.pages || 1
        for (let pageNumber = 2; pageNumber <= pages; pageNumber++) {
          const separator = path.includes('?') ? '&' : '?'
          const response = await api(`${path}${separator}page=${pageNumber}`)
          items.push(...response.data.items)
        }
        if (live) setLookups(current => ({ ...current, [source]: items }))
      } catch (error) {
        if (live) {
          setLookups(current => ({ ...current, [source]: [] }))
          setErr(error.message)
        }
      }
    }
    refSources.forEach(loadLookup)
    return () => { live = false }
  }, [refSources])
  useEffect(() => { if (isAdmin) api('/branches').then(r => setBranches(r.data.items)).catch(() => {}) }, [isAdmin])

  const filterQuery = Object.entries(filters).filter(([, v]) => v).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('')
  const listQuery = cfg.listQueryForUser?.(user) || ''
  const load = useCallback(() => api(`/school/${cfg.path}?limit=15&page=${page}${q ? `&q=${encodeURIComponent(q)}` : ''}${filterQuery}${listQuery ? `&${listQuery}` : ''}`)
    .then(r => {
      const search = q.trim().toLowerCase()
      const fetched = r.data.items || []
      const filtered = search ? fetched.filter(row => JSON.stringify(row).toLowerCase().includes(search)) : fetched
      setItems(filtered)
      setPagination(search ? { ...r.data.pagination, total: filtered.length, pages: 1 } : r.data.pagination)
      setErr('')
    }).catch(e => { setItems([]); setPagination(null); setErr(e.message) }), [cfg.path, page, q, filterQuery, listQuery])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])
  useEffect(() => {
    if (cfg.key !== 'exams') { setExamRows([]); return undefined }
    let active = true
    const loadExams = async () => {
      try {
        const first = await api('/school/exams?limit=100')
        const rows = [...first.data.items]
        const pages = first.data.pagination?.pages || 1
        for (let pageNumber = 2; pageNumber <= pages; pageNumber++) rows.push(...(await api(`/school/exams?limit=100&page=${pageNumber}`)).data.items)
        if (active) setExamRows(rows)
      } catch { if (active) setExamRows([]) }
    }
    loadExams()
    return () => { active = false }
  }, [cfg.key])

  const fieldOf = key => allFields(cfg.fields).find(x => x[0] === key)
  const cell = (key, v, row) => {
    if (cfg.render?.[key]) return cfg.render[key](row, lookups)
    const f = fieldOf(key)
    if (f?.[2] === 'multiRef') {
      const src = REF_SOURCES[f[3]]
      return (Array.isArray(v) ? v : v ? [v] : []).map(value => {
        const id = value && typeof value === 'object' ? value._id : value
        const item = (lookups[f[3]] || []).find(option => String((src.value || (o => o._id))(option)) === String(id))
        return src.label(item || (value && typeof value === 'object' ? value : { _id: id, name: id }))
      }).join(', ') || '—'
    }
    if (f?.[2] === 'ref' && v) { const src = REF_SOURCES[f[3]]; if (src.value) return v; const it = (lookups[f[3]] || []).find(i => i._id === v) || (lookups[`${f[3]}-all`] || []).find(i => i._id === v); return it ? src.label(it) : '…' }
    if (f?.[2] === 'select' && v) { const hit = (f[3] || []).map(o => Array.isArray(o) ? o : [o, label(o)]).find(([x]) => x === v); if (hit) return hit[1] }
    if (f?.[2] === 'time') return fmtTime(v)
    return fmtVal(typeof v === 'string' && f?.[2] === 'text' ? normText(key, v) : v)   // lists always show "Grade 5", section "B"
  }
  const head = key => cfg.heads?.[key] || (fieldOf(key)?.[1] || humanize(key)).replace(/ \(.*\)$/, '')

  const open = (mode, extra = {}) => { setFormErr(''); setErr(''); setOk(''); setDlg({ mode, ...extra }) }
  const openCreate = () => { setForm(cfg.defaults || {}); open('create', { title: `Add ${(cfg.singular || cfg.title).toLowerCase()}` }) }
  const openEdit = item => { const copy = JSON.parse(JSON.stringify(item)); setForm(cfg.toForm ? cfg.toForm(copy, lookups) : copy); open('edit', { item, title: `Edit ${cfg.title.toLowerCase()}` }) }
  const openHeader = h => { setForm({}); open('header', { header: h, title: h.label }) }
  const startAction = async (item, a) => {
    if (a.fields) {
      setForm(a.defaultValues ? a.defaultValues(item) : {})
      return open(a.viewOnly ? 'view' : 'action', { item, action: a, title: a.label })
    }
    const message = typeof a.confirm === 'function' ? a.confirm(item) : a.confirm
    if (message && !(await confirm(message, { title: a.label, confirmLabel: a.confirmLabel || 'Continue', destructive: a.destructive }))) return
    runAction(item, a, {})
  }
  const runAction = async (item, a, values) => {
    setBusy(true); setErr(''); setOk('')
    try { const r = await a.submit(item, values); setOk(typeof a.done === 'function' ? a.done(r) : a.done || 'Done.'); setDlg(null); load() }
    catch (e) { dlg ? setFormErr(e.message) : setErr(e.message) } finally { setBusy(false) }
  }
  // keep only filled values; for line items drop completely empty rows
  const clean = (fields, v) => Object.fromEntries(fields.map(f => [f[0], f[2] === 'lines' ? (v[f[0]] || []).filter(r => Object.values(r).some(x => x !== '' && x != null)) : v[f[0]]]).filter(([, x]) => x !== undefined && x !== ''))

  const fields = dlg?.mode === 'action' || dlg?.mode === 'view' ? dlg.action.fields : dlg?.mode === 'header' ? dlg.header.fields : cfg.fields
  const visibleFields = dlg?.mode === 'edit' && cfg.optionalOnEdit?.length
    ? fields.map(field => cfg.optionalOnEdit.includes(field[0]) ? [...field.slice(0, 4), null, ...field.slice(5)] : field)
    : fields
  const permissionHours = cfg.key === 'leaves' && form.leaveType === 'PERMISSION' && form.fromTime && form.toTime
    ? (value => value > 0 ? `${(value / 60).toFixed(2)} hour(s)` : 'End time must be after start time.')(
      (Number(form.toTime.slice(0, 2)) * 60 + Number(form.toTime.slice(3, 5)))
        - (Number(form.fromTime.slice(0, 2)) * 60 + Number(form.fromTime.slice(3, 5))))
    : ''
  const examConflict = cfg.key === 'exams' && dlg ? examDateConflict(form, examRows, dlg.item?._id) : ''
  const submit = async e => {
    e.preventDefault(); setFormErr('')
    if (dlg.mode === 'view') return setDlg(null)
    const shown = fields.filter(f => !f[5] || f[5](form))   // fields hidden by their showIf are neither required nor sent
    const missing = shown.find(([k, , t, , req]) => req === '*' && !(dlg.mode === 'edit' && cfg.optionalOnEdit?.includes(k)) && t !== 'lines' && (form[k] === undefined || form[k] === '' || (['multiRef', 'multiSelect'].includes(t) && !form[k]?.length)))
    if (missing) return setFormErr(`${missing[1].replace(/ \(.*\)$/, '')} is required.`)
    if (examConflict) return setFormErr(examConflict)
    let body = clean(shown, form)
    if (cfg.key === 'leaves' && body.leaveType === 'PERMISSION') body.toDate = body.fromDate
    const invalid = dlg.mode === 'edit' || dlg.mode === 'create' ? cfg.validate?.(body) : ''
    if (invalid) return setFormErr(invalid)
    if (cfg.toBody && (dlg.mode === 'edit' || dlg.mode === 'create')) body = cfg.toBody(body)
    if (dlg.mode === 'action') {
      const message = typeof dlg.action.confirm === 'function' ? dlg.action.confirm(dlg.item, body) : dlg.action.confirm
      if (message && !(await confirm(message, { title: dlg.action.label, confirmLabel: dlg.action.confirmLabel || 'Continue', destructive: dlg.action.destructive }))) return
      return runAction(dlg.item, dlg.action, body)
    }
    const confirmation = cfg.confirmChange?.({ mode: dlg.mode, item: dlg.item, values: body })
    if (confirmation && !(await confirm(confirmation, { title: 'Confirm approval', confirmLabel: 'Approve' }))) return
    setBusy(true)
    try {
      let headerResult
      if (dlg.mode === 'header') headerResult = await dlg.header.submit(body)
      else if (dlg.mode === 'create') {
        if (cfg.createRequest) {
          if (isAdmin && !cfg.branchFromSelection) body.branchId = form.branchId || branches[0]?._id
          headerResult = await cfg.createRequest(body)
        }
        else { if (isAdmin && !cfg.branchFromSelection) body.branchId = form.branchId || branches[0]?._id; await api(`/school/${cfg.path}`, { method: 'POST', body }) }
      }
      else await api(`/school/${cfg.path}/${dlg.item._id}`, { method: 'PATCH', body })
      setOk(dlg.mode === 'header' ? (typeof dlg.header.done === 'function' ? dlg.header.done(headerResult) : dlg.header.done) : dlg.mode === 'create' && cfg.createRequest ? headerResult?.message || 'Saved.' : dlg.mode === 'create' ? 'Saved.' : 'Updated.'); setDlg(null); load()
    } catch (e2) { setFormErr(e2.message) } finally { setBusy(false) }
  }
  const remove = async it => { if (!(await confirm(`Delete ${cfg.title.toLowerCase()} record permanently?`, { title: 'Delete record', confirmLabel: 'Delete', destructive: true }))) return; try { await api(`/school/${cfg.path}/${it._id}`, { method: 'DELETE' }); setOk('Deleted.'); load() } catch (e) { setErr(e.message) } }
  const actionAllowed = a => can(a.perm || 'edit') && (!a.roles || a.roles.includes(accessRole))   // row buttons that change data need Edit; Download needs only View
  const visibleActions = it => (cfg.actions || []).filter(a => (!a.show || a.show(it, user)) && actionAllowed(a))
  const canCreate = can('create') && !cfg.noCreate && (!cfg.createRoles || cfg.createRoles.includes(accessRole))
  const canBulkImport = can('create') && BULK_IMPORT_KEYS.has(cfg.key) && (!cfg.createRoles || cfg.createRoles.includes(accessRole))
  const canEditRows = can('edit') && (!cfg.editRoles || cfg.editRoles.includes(accessRole))
  const canDeleteRows = can('delete') && (!cfg.deleteRoles || cfg.deleteRoles.includes(accessRole))
  const hasActions = (canEditRows && cfg.fields.length > 0) || canDeleteRows || (cfg.actions || []).some(actionAllowed)

  const exportAll = async format => {
    try {
      const first = await api(`/school/${cfg.path}?limit=100${q ? `&q=${encodeURIComponent(q)}` : ''}${filterQuery}${listQuery ? `&${listQuery}` : ''}`)
      const allRows = [...first.data.items]
      const pages = first.data.pagination?.pages || 1
      for (let pageNumber = 2; pageNumber <= pages; pageNumber++) {
        const response = await api(`/school/${cfg.path}?limit=100&page=${pageNumber}${q ? `&q=${encodeURIComponent(q)}` : ''}${filterQuery}${listQuery ? `&${listQuery}` : ''}`)
        allRows.push(...response.data.items)
      }
      const excludedNames = /(photo|image|picture|certificate|gallery|document|attachment|upload|signature|logo|media|file|scan)/i
      const exportColumns = cfg.cols.filter(column => !excludedNames.test(String(column)) && !excludedNames.test(String(head(column))))
      const headers = exportColumns.map(c => head(c))
      const rows = allRows.map(row => exportColumns.map(c => cell(c, row[c], row)))
      if (format === 'excel') downloadTableExcel(`${cfg.key || cfg.path}-report.xls`, cfg.title, headers, rows)
      else downloadTablePdf(`${cfg.title} Report`, headers, rows)
    } catch (e) {
      setErr(e.message)
    }
  }
  const bulkFields = cfg.bulkFields || cfg.fields.filter(field => field[2] !== 'hidden' && (field[2] !== 'custom' || field[0] === 'studentIds' || field[0] === 'previousInstitutionCertificates'))

  const exportDisabledKeys = new Set(['admissions', 'fee-structures'])
  const headerButtons = (cfg.headerActions || []).filter(h => can(h.perm || 'create') && (!h.roles || h.roles.includes(accessRole)))
  if ((cfg.allowedRoles && !cfg.allowedRoles.includes(accessRole)) || (tenant && !can('view'))) return <><PageHeader exportable={false} title={cfg.title} description="" /><NoAccess what={`the ${cfg.title} module`} /></>
  return <>
    <PageHeader exportable={false} title={cfg.title} description={`View${canCreate ? ', add' : ''}${can('edit') ? ', edit' : ''}${can('delete') ? ' and delete' : ''} ${cfg.title.toLowerCase()}.`}
      action={<>{headerButtons.length < 2 && headerButtons.map(h => <button key={h.label} className="secondary-button" onClick={() => openHeader(h)}>{h.label}</button>)}
        {!exportDisabledKeys.has(cfg.key) && <button type="button" className="secondary-button" onClick={() => exportAll('excel')}><FileSpreadsheet size={16} /> Excel</button>}
        {!exportDisabledKeys.has(cfg.key) && <button type="button" className="secondary-button" onClick={() => exportAll('pdf')}><FileText size={16} /> PDF</button>}
        {canBulkImport && bulkFields.length > 0 && <button className="secondary-button" onClick={() => setBulkOpen(open => !open)}><Upload size={16} /> Bulk upload</button>}
        {canCreate && <button className="primary-button" onClick={openCreate}><Plus size={17} /> Add</button>}</>} />
    {headerButtons.length >= 2 && <div className="module-quick-actions" data-testid="quick-actions"><span>Quick actions</span>
      {headerButtons.map(h => <button key={h.label} type="button" className="secondary-button" onClick={() => openHeader(h)}>{h.label}</button>)}</div>}
    <OkBox msg={ok} /><ErrorBox msg={err} />
    {cfg.key === 'leaves' && isAdmin && can('edit') && <LeaveDuplicateSettings />}
    {cfg.key === 'notifications' && isAdmin && <PushStatus />}
    {cfg.key === 'notifications' && isAdmin && tenant?.modules?.includes('INVENTORY') && tenant?.permissions?.INVENTORY?.includes('view') && <LowStockPanel />}
    {bulkOpen && <BulkImportPanel cfg={cfg} fields={bulkFields} lookups={lookups} branches={branches} onComplete={() => { setOk('CSV records imported.'); load() }} onClose={() => setBulkOpen(false)} />}
    <section className="panel listing-panel">
      <div className="list-toolbar"><div className="search-box list-search"><Search size={16} /><input placeholder="Search..." value={q} onChange={e => { setQ(e.target.value); setPage(1) }} /></div>
        {(cfg.filters || []).map(([k, text, type, src]) => <select key={k} className="plain-input" style={{ width: 200 }} value={filters[k] || ''} onChange={e => { setFilters(f => ({ ...f, [k]: e.target.value })); setPage(1) }}><option value="">{text}</option>
          {type === 'ref' ? (lookups[src] || []).map(o => <option key={o._id} value={o._id}>{REF_SOURCES[src].label(o)}</option>) : src.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>)}</div>
      <div className="table-scroll"><table className="data-table"><thead><tr><th className="sno-col">S.No</th>{cfg.cols.map(c => <th key={c}>{head(c)}</th>)}{hasActions && <th className="action-col">Action</th>}</tr></thead>
        <tbody>{items.map((it, index) => <tr key={it._id}><td className="sno-col">{((pagination?.page || page) - 1) * (pagination?.limit || 15) + index + 1}</td>{cfg.cols.map(c => <td key={c}>{cell(c, it[c], it)}</td>)}
          {hasActions && <td><RowButtons
            extra={visibleActions(it).map(a => { const Icon = a.icon; return <button key={a.label} type="button" className="secondary-button" style={Icon ? { ...btn, width: 36, padding: 0 } : btn} title={a.label} aria-label={a.label} onClick={() => startAction(it, a)}>{Icon ? <Icon size={16} /> : a.label}</button> })}
          onEdit={canEditRows && cfg.fields.length && (!cfg.canEditRow || cfg.canEditRow(it)) ? () => openEdit(it) : null} onDelete={canDeleteRows && (!cfg.canDeleteRow || cfg.canDeleteRow(it)) ? () => remove(it) : null} />{cfg.rowNote?.(it) && <span className="row-note">{cfg.rowNote(it)}</span>}</td>}</tr>)}</tbody></table>
        {!items.length && !err && <div className="empty-state">No records yet.</div>}</div>
      <Pager pagination={pagination} onPage={setPage} />
    </section>
    {dlg && <Modal title={dlg.title} onClose={() => setDlg(null)} wide={allFields(fields).some(f => f[2] === 'lines') || dlg.mode === 'action' || dlg.mode === 'view'}>
      <form onSubmit={submit}>
        {dlg.mode === 'create' && branches.length > 1 && !cfg.branchFromStudent && !cfg.branchFromSelection && <label className="field-label">Branch<select className="plain-input" value={form.branchId || branches[0]._id} onChange={e => setForm({ ...form, branchId: e.target.value })}>{branches.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}</select></label>}
        <FormFields fields={visibleFields} values={form} setValues={setForm} lookups={lookups} />
        {examConflict && <ErrorBox msg={examConflict} />}
        {permissionHours && <p className="muted-line" style={{ margin: '8px 0' }}>Calculated permission duration: <strong>{permissionHours}</strong></p>}
        <ErrorBox msg={formErr} />
        <div className="modal-actions">{dlg.mode !== 'view' && <button type="button" className="secondary-button" onClick={() => setDlg(null)}>Cancel</button>}<button className={dlg.mode === 'view' ? 'secondary-button' : 'primary-button'} disabled={busy}>{dlg.mode === 'view' ? 'Close' : busy ? 'Saving…' : dlg.mode === 'edit' ? 'Update' : dlg.mode === 'create' ? 'Save' : 'Confirm'}</button></div>
      </form></Modal>}
  </>
}
