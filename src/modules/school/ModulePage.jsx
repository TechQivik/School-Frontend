import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import FormFields from '../../components/common/FormFields'
import { ErrorBox, Modal, NoAccess, OkBox, Pager, RowButtons, fmtVal, humanize, useTenant } from '../../components/common/ui'
import { REF_SOURCES } from './moduleConfig'
import { fmtTime, normText } from '../../utils/format'
import { api } from '../../api/client'
import { useAuth } from '../../context/AuthContext'

const allFields = fs => fs.flatMap(f => f[2] === 'lines' ? [f, ...f[3]] : [f])
const btn = { height: 32, padding: '0 12px', fontSize: 12 }

export default function ModulePage({ cfg }) {
  const { user } = useAuth()
  const tenant = useTenant()
  const perms = tenant?.permissions?.[cfg.module] || []
  const can = a => perms.includes(a)   // the same rule for every role: only what was ticked under User roles
  const [items, setItems] = useState([]), [pagination, setPagination] = useState(null), [page, setPage] = useState(1), [q, setQ] = useState('')
  const [err, setErr] = useState(''), [ok, setOk] = useState(''), [branches, setBranches] = useState([]), [lookups, setLookups] = useState({})
  const [dlg, setDlg] = useState(null) // { mode: create | edit | action | header, item?, action?, title }
  const [form, setForm] = useState({}), [formErr, setFormErr] = useState(''), [busy, setBusy] = useState(false)

  const refSources = useMemo(() => [...new Set([...[...allFields(cfg.fields), ...(cfg.actions || []).flatMap(a => allFields(a.fields || [])), ...allFields(cfg.headerAction?.fields || [])].filter(f => f[2] === 'ref').map(f => f[3]), ...(cfg.lookups || [])])], [cfg])
  useEffect(() => { setPage(1); setQ(''); setItems([]); setErr(''); setOk(''); setDlg(null) }, [cfg.path])
  useEffect(() => { let live = true; refSources.forEach(s => api(REF_SOURCES[s].path).then(r => live && setLookups(x => ({ ...x, [s]: r.data.items }))).catch(() => live && setLookups(x => ({ ...x, [s]: [] })))); return () => { live = false } }, [refSources])
  useEffect(() => { if (user.role === 'SCHOOL_ADMIN') api('/branches').then(r => setBranches(r.data.items)).catch(() => {}) }, [user.role])

  const load = useCallback(() => api(`/school/${cfg.path}?limit=15&page=${page}${q ? `&q=${encodeURIComponent(q)}` : ''}`)
    .then(r => { setItems(r.data.items); setPagination(r.data.pagination); setErr('') }).catch(e => { setItems([]); setPagination(null); setErr(e.message) }), [cfg.path, page, q])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])

  const fieldOf = key => allFields(cfg.fields).find(x => x[0] === key)
  const cell = (key, v, row) => {
    if (cfg.render?.[key]) return cfg.render[key](row, lookups)
    const f = fieldOf(key)
    if (f?.[2] === 'ref' && v) { const it = (lookups[f[3]] || []).find(i => i._id === v); return it ? REF_SOURCES[f[3]].label(it) : '…' }
    if (f?.[2] === 'time') return fmtTime(v)
    return fmtVal(typeof v === 'string' && f?.[2] === 'text' ? normText(key, v) : v)   // lists always show "Grade 5", section "B"
  }
  const head = key => cfg.heads?.[key] || (fieldOf(key)?.[1] || humanize(key)).replace(/ \(.*\)$/, '')

  const open = (mode, extra = {}) => { setFormErr(''); setErr(''); setOk(''); setDlg({ mode, ...extra }) }
  const openCreate = () => { setForm({}); open('create', { title: `Add ${cfg.title.toLowerCase()}` }) }
  const openEdit = item => { setForm(JSON.parse(JSON.stringify(item))); open('edit', { item, title: `Edit ${cfg.title.toLowerCase()}` }) }
  const openHeader = () => { setForm({}); open('header', { title: cfg.headerAction.label }) }
  const startAction = (item, a) => {
    if (a.fields) { setForm({}); return open('action', { item, action: a, title: a.label }) }
    if (a.confirm && !confirm(a.confirm)) return
    runAction(item, a, {})
  }
  const runAction = async (item, a, values) => {
    setBusy(true); setErr(''); setOk('')
    try { const r = await a.submit(item, values); setOk(typeof a.done === 'function' ? a.done(r) : a.done || 'Done.'); setDlg(null); load() }
    catch (e) { dlg ? setFormErr(e.message) : setErr(e.message) } finally { setBusy(false) }
  }
  // keep only filled values; for line items drop completely empty rows
  const clean = (fields, v) => Object.fromEntries(fields.map(f => [f[0], f[2] === 'lines' ? (v[f[0]] || []).filter(r => Object.values(r).some(x => x !== '' && x != null)) : v[f[0]]]).filter(([, x]) => x !== undefined && x !== ''))

  const fields = dlg?.mode === 'action' ? dlg.action.fields : dlg?.mode === 'header' ? cfg.headerAction.fields : cfg.fields
  const submit = async e => {
    e.preventDefault(); setFormErr('')
    const missing = fields.find(([k, , t, , req]) => req === '*' && t !== 'lines' && (form[k] === undefined || form[k] === ''))
    if (missing) return setFormErr(`${missing[1].replace(/ \(.*\)$/, '')} is required.`)
    const body = clean(fields, form)
    const invalid = dlg.mode === 'edit' || dlg.mode === 'create' ? cfg.validate?.(body) : ''
    if (invalid) return setFormErr(invalid)
    if (dlg.mode === 'action') return runAction(dlg.item, dlg.action, body)
    setBusy(true)
    try {
      if (dlg.mode === 'header') await cfg.headerAction.submit(body)
      else if (dlg.mode === 'create') { if (user.role === 'SCHOOL_ADMIN') body.branchId = form.branchId || branches[0]?._id; await api(`/school/${cfg.path}`, { method: 'POST', body }) }
      else await api(`/school/${cfg.path}/${dlg.item._id}`, { method: 'PATCH', body })
      setOk(dlg.mode === 'header' ? cfg.headerAction.done : dlg.mode === 'create' ? 'Saved.' : 'Updated.'); setDlg(null); load()
    } catch (e2) { setFormErr(e2.message) } finally { setBusy(false) }
  }
  const remove = async it => { if (!confirm('Delete this record permanently?')) return; try { await api(`/school/${cfg.path}/${it._id}`, { method: 'DELETE' }); setOk('Deleted.'); load() } catch (e) { setErr(e.message) } }
  const actionAllowed = a => can(a.perm || 'edit') && (!a.roles || a.roles.includes(user.role))   // row buttons that change data need Edit; Download needs only View
  const visibleActions = it => (cfg.actions || []).filter(a => (!a.show || a.show(it)) && actionAllowed(a))
  const hasActions = (can('edit') && cfg.fields.length > 0) || can('delete') || (cfg.actions || []).some(actionAllowed)

  const HA = cfg.headerAction
  if (tenant?.permissions && !can('view')) return <><PageHeader title={cfg.title} description="" /><NoAccess what={`the ${cfg.title} module`} /></>
  return <>
    <PageHeader title={cfg.title} description={`View${can('create') ? ', add' : ''}${can('edit') ? ', edit' : ''}${can('delete') ? ' and delete' : ''} ${cfg.title.toLowerCase()}.`}
      action={<>{HA && can('create') && user.role === 'SCHOOL_ADMIN' && <button className="secondary-button" onClick={openHeader}>{HA.label}</button>}
        {!cfg.noCreate && can('create') && <button className="primary-button" onClick={openCreate}><Plus size={17} /> Add</button>}</>} />
    <OkBox msg={ok} /><ErrorBox msg={err} />
    <section className="panel listing-panel">
      <div className="list-toolbar"><div className="search-box list-search"><Search size={16} /><input placeholder="Search..." value={q} onChange={e => { setQ(e.target.value); setPage(1) }} /></div></div>
      <div className="table-scroll"><table className="data-table"><thead><tr>{cfg.cols.map(c => <th key={c}>{head(c)}</th>)}{hasActions && <th className="action-col">Action</th>}</tr></thead>
        <tbody>{items.map(it => <tr key={it._id}>{cfg.cols.map(c => <td key={c}>{cell(c, it[c], it)}</td>)}
          {hasActions && <td><RowButtons
            extra={visibleActions(it).map(a => <button key={a.label} className="secondary-button" style={btn} onClick={() => startAction(it, a)}>{a.label}</button>)}
            onEdit={can('edit') && cfg.fields.length ? () => openEdit(it) : null} onDelete={can('delete') ? () => remove(it) : null} /></td>}</tr>)}</tbody></table>
        {!items.length && !err && <div className="empty-state">No records yet.</div>}</div>
      <Pager pagination={pagination} onPage={setPage} />
    </section>
    {dlg && <Modal title={dlg.title} onClose={() => setDlg(null)} wide={allFields(fields).some(f => f[2] === 'lines')}>
      <form onSubmit={submit}>
        {dlg.mode === 'create' && branches.length > 1 && <label className="field-label">Branch<select className="plain-input" value={form.branchId || branches[0]._id} onChange={e => setForm({ ...form, branchId: e.target.value })}>{branches.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}</select></label>}
        <FormFields fields={fields} values={form} setValues={setForm} lookups={lookups} />
        <ErrorBox msg={formErr} />
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDlg(null)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : dlg.mode === 'edit' ? 'Update' : dlg.mode === 'create' ? 'Save' : 'Confirm'}</button></div>
      </form></Modal>}
  </>
}
