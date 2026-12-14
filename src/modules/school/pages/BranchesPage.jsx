import { useCallback, useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, Modal, NoAccess, OkBox, RowButtons, usePerm } from '../../../components/common/ui'
import { api } from '../../../api/client'

const blank = { name: '', code: '', city: '', address: '' }
export default function BranchesPage() {
  const [rows, setRows] = useState([]), [dlg, setDlg] = useState(null), [f, setF] = useState(blank), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  const load = useCallback(() => api('/branches').then(r => setRows(r.data.items)).catch(e => setErr(e.message)), [])
  useEffect(() => { load() }, [load])
  const open = b => { setErr(''); setF(b ? { name: b.name, city: b.city || '', address: b.address || '' } : blank); setDlg(b ? { edit: b } : {}) }
  const save = async e => { e.preventDefault(); setBusy(true); setErr('')
    try { if (dlg.edit) await api(`/branches/${dlg.edit._id}`, { method: 'PATCH', body: f }); else await api('/school/branches', { method: 'POST', body: f })
      setOk(dlg.edit ? 'Branch updated.' : 'Branch created.'); setDlg(null); load() } catch (x) { setErr(x.message) } finally { setBusy(false) } }
  const toggle = async b => { try { await api(`/branches/${b._id}`, { method: 'PATCH', body: { isActive: !b.isActive } }); load() } catch (x) { setErr(x.message) } }
  const del = async b => { if (!confirm(`Delete branch ${b.name}?`)) return; try { await api(`/branches/${b._id}`, { method: 'DELETE' }); setOk('Branch deleted.'); load() } catch (x) { setErr(x.message) } }
  const { loaded, can } = usePerm('MULTI_BRANCH')
  if (loaded && !can('view')) return <><PageHeader title="Branches" description="" /><NoAccess what="Branches" /></>
  return <><PageHeader title="Branches" description="One school, many campuses. Adding branches needs the Multi-branch module in your plan." action={can('create') && <button className="primary-button" onClick={() => open()}><Plus size={17} /> Add branch</button>} />
    <OkBox msg={ok} /><ErrorBox msg={!dlg ? err : ''} />
    <section className="panel listing-panel"><div className="table-scroll"><table className="data-table"><thead><tr><th>Branch</th><th>Code</th><th>City</th><th>Type</th><th>Status</th>{(can('edit') || can('delete')) && <th className="action-col">Action</th>}</tr></thead>
      <tbody>{rows.map(b => <tr key={b._id}><td><strong>{b.name}</strong></td><td>{b.code}</td><td>{b.city || '—'}</td><td>{b.isMain ? 'Main' : 'Branch'}</td>
        <td><span className={`status-pill ${b.isActive ? 'active' : 'suspended'}`}><i />{b.isActive ? 'ACTIVE' : 'INACTIVE'}</span></td>
        {(can('edit') || can('delete')) && <td><RowButtons extra={!b.isMain && can('edit') && <button className="secondary-button" style={{ height: 32, padding: '0 12px', fontSize: 12 }} onClick={() => toggle(b)}>{b.isActive ? 'Deactivate' : 'Activate'}</button>} onEdit={can('edit') ? () => open(b) : null} onDelete={b.isMain || !can('delete') ? null : () => del(b)} /></td>}</tr>)}</tbody></table>
      {!rows.length && <div className="empty-state">No branches yet.</div>}</div></section>
    {dlg && <Modal title={dlg.edit ? `Edit ${dlg.edit.name}` : 'Add branch'} subtitle={dlg.edit ? `Code ${dlg.edit.code} cannot be changed` : undefined} onClose={() => setDlg(null)}><form onSubmit={save}>
      <label className="field-label"><span>Branch name <span style={{ color: '#c65353' }}>*</span></span><input className="plain-input" required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
      {!dlg.edit && <label className="field-label"><span>Branch code <span style={{ color: '#c65353' }}>*</span></span><input className="plain-input" required value={f.code} onChange={e => setF({ ...f, code: e.target.value })} /></label>}
      <label className="field-label">City<input className="plain-input" value={f.city} onChange={e => setF({ ...f, city: e.target.value })} /></label>
      <label className="field-label">Address<input className="plain-input" value={f.address} onChange={e => setF({ ...f, address: e.target.value })} /></label>
      <ErrorBox msg={err} /><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDlg(null)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div></form></Modal>}</>
}
