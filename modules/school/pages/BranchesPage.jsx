import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, Modal, NoAccess, OkBox, RowButtons, usePerm } from '../../../components/common/ui'
import { capWords } from '../../../utils/format'
import { api } from '../../../api/client'
import { useConfirm } from '../../../components/common/ConfirmProvider'

const blank = { name: '', code: '', city: '', address: '', phone: '', incharge: '', parentBranchId: '' }
const small = { height: 32, padding: '0 12px', fontSize: 12 }

// A school has one MAIN branch; every other campus is a SUB-BRANCH of it. Sub-branches are created inside the same school,
// so no separate school account is needed.
export default function BranchesPage() {
  const confirm = useConfirm()
  const [rows, setRows] = useState([]), [dlg, setDlg] = useState(null), [f, setF] = useState(blank), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  const load = useCallback(() => api('/branches').then(r => setRows(r.data.items)).catch(e => setErr(e.message)), [])
  useEffect(() => { load() }, [load])
  const mains = useMemo(() => rows.filter(b => !b.parentBranchId).sort((a, b) => (b.isMain - a.isMain) || a.name.localeCompare(b.name)), [rows])
  const subsOf = id => rows.filter(b => String(b.parentBranchId) === String(id)).sort((a, b) => a.name.localeCompare(b.name))
  const tree = mains.flatMap(m => [m, ...subsOf(m._id)])
  const nameOf = id => capWords(rows.find(b => b._id === id)?.name) || '—'

  const open = (b, parentId) => {
    setErr('')
    setF(b ? { name: b.name, city: b.city || '', address: b.address || '', phone: b.phone || '', incharge: b.incharge || '' } : { ...blank, parentBranchId: parentId || mains.find(m => m.isMain)?._id || mains[0]?._id || '' })
    setDlg(b ? { edit: b } : {})
  }
  const save = async e => {
    e.preventDefault(); setBusy(true); setErr('')
    try {
      if (dlg.edit) await api(`/branches/${dlg.edit._id}`, { method: 'PATCH', body: f })
      else await api('/school/branches', { method: 'POST', body: f })
      setOk(dlg.edit ? 'Branch updated.' : 'Sub branch created under its main branch.'); setDlg(null); load()
    } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const toggle = async b => { try { await api(`/branches/${b._id}`, { method: 'PATCH', body: { isActive: !b.isActive } }); load() } catch (x) { setErr(x.message) } }
  const del = async b => { if (!(await confirm(`Delete ${b.name}?`, { title: 'Delete branch', confirmLabel: 'Delete branch', destructive: true }))) return; try { await api(`/branches/${b._id}`, { method: 'DELETE' }); setOk('Branch deleted.'); load() } catch (x) { setErr(x.message) } }
  const { loaded, can } = usePerm('MULTI_BRANCH')
  if (loaded && !can('view')) return <><PageHeader title="Branches" description="" /><NoAccess what="Branches" /></>
  const showActions = can('edit') || can('delete') || can('create')
  return <><PageHeader title="Branches" description="Your main branch and its sub branches. Sub branches belong to the same school, so they need no separate school account. Adding them needs the Multi-branch module in your plan." action={can('create') && <button className="primary-button" onClick={() => open()}><Plus size={17} /> Add sub branch</button>} />
    <OkBox msg={ok} /><ErrorBox msg={!dlg ? err : ''} />
    <section className="panel listing-panel"><div className="table-scroll"><table className="data-table"><thead><tr><th>Branch</th><th>Code</th><th>Type</th><th>In-charge</th><th>Phone</th><th>City</th><th>Status</th>{showActions && <th className="action-col">Action</th>}</tr></thead>
      <tbody>{tree.map(b => { const sub = !!b.parentBranchId; return <tr key={b._id} style={sub ? { background: '#fafcff' } : undefined}>
        <td style={sub ? { paddingLeft: 34 } : undefined}>{sub && <span style={{ color: '#94a3b8', marginRight: 6 }}>└</span>}<strong>{capWords(b.name)}</strong></td><td>{b.code}</td>
        <td>{sub ? <>Sub branch<span className="muted-line">of {nameOf(b.parentBranchId)}</span></> : <>Main branch{subsOf(b._id).length > 0 && <span className="muted-line">{subsOf(b._id).length} sub branch(es)</span>}</>}</td>
        <td>{capWords(b.incharge) || '—'}</td><td>{b.phone || '—'}</td><td>{capWords(b.city) || '—'}</td>
        <td><span className={`status-pill ${b.isActive ? 'active' : 'suspended'}`}><i />{b.isActive ? 'ACTIVE' : 'INACTIVE'}</span></td>
        {showActions && <td><RowButtons extra={<>
          {!sub && can('create') && <button className="secondary-button" style={small} onClick={() => open(null, b._id)}>Add sub branch</button>}
          {!b.isMain && can('edit') && <button className="secondary-button" style={small} onClick={() => toggle(b)}>{b.isActive ? 'Deactivate' : 'Activate'}</button>}</>}
          onEdit={can('edit') ? () => open(b) : null} onDelete={b.isMain || !can('delete') ? null : () => del(b)} /></td>}</tr> })}</tbody></table>
      {!rows.length && <div className="empty-state">No branches yet.</div>}</div></section>
    {dlg && <Modal title={dlg.edit ? `Edit ${capWords(dlg.edit.name)}` : 'Add sub branch'} subtitle={dlg.edit ? `Code ${dlg.edit.code} cannot be changed` : 'Created inside your school, under the main branch you choose.'} onClose={() => setDlg(null)}><form onSubmit={save}>
      {!dlg.edit && <label className="field-label"><span>Main branch <span style={{ color: '#c65353' }}>*</span></span><select className="plain-input" required value={f.parentBranchId} onChange={e => setF({ ...f, parentBranchId: e.target.value })}>{mains.map(m => <option key={m._id} value={m._id}>{capWords(m.name)}{m.city ? ` — ${capWords(m.city)}` : ''}</option>)}</select></label>}
      <label className="field-label"><span>{dlg.edit ? 'Branch name' : 'Sub branch name'} <span style={{ color: '#c65353' }}>*</span></span><input className="plain-input" required value={f.name} onChange={e => setF({ ...f, name: capWords(e.target.value) })} /></label>
      {!dlg.edit && <label className="field-label"><span>Branch code <span style={{ color: '#c65353' }}>*</span></span><input className="plain-input" required value={f.code} onChange={e => setF({ ...f, code: e.target.value })} /></label>}
      <label className="field-label">In-charge (principal / coordinator)<input className="plain-input" value={f.incharge} onChange={e => setF({ ...f, incharge: capWords(e.target.value) })} /></label>
      <label className="field-label">Phone<input className="plain-input" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></label>
      <label className="field-label">City<input className="plain-input" value={f.city} onChange={e => setF({ ...f, city: capWords(e.target.value) })} /></label>
      <label className="field-label">Address<input className="plain-input" value={f.address} onChange={e => setF({ ...f, address: e.target.value })} /></label>
      <ErrorBox msg={err} /><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDlg(null)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div></form></Modal>}</>
}
