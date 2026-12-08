import { useCallback, useEffect, useState } from 'react'
import { Plus, Search, Trash2, X } from 'lucide-react'
import PageHeader from '../../components/common/PageHeader'
import { api } from '../../api/client'
import { useAuth } from '../../context/AuthContext'

// Where each 'ref' dropdown gets its options, and how an option is labelled.
const REF_SOURCES = {
  classes: { path: '/school/classes?limit=100', label: c => `${c.name}${c.section ? ' - ' + c.section : ''}`, empty: 'No classes yet. Add one in "Classes & boards" first.' },
  students: { path: '/school/students?limit=100', label: s => `${s.name}${s.admissionNo ? ' (' + s.admissionNo + ')' : ''}`, empty: 'No students yet. Add one in "Students" first.' },
  'academic-years': { path: '/school/academic-years?limit=100', label: y => `${y.name}${y.isCurrent ? ' (current)' : ''}`, empty: 'No academic years yet. Open "Academic years" in the menu and add one first (e.g. 2026-27).' },
}

const fmt = v => v === true ? 'Yes' : v === false ? 'No' : (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) ? v.slice(0, 10) : (v ?? '—')

export default function ModulePage({ cfg }) {
  const { user } = useAuth()
  const [items, setItems] = useState([]), [q, setQ] = useState(''), [err, setErr] = useState(''), [show, setShow] = useState(false)
  const [branches, setBranches] = useState([]), [form, setForm] = useState({}), [saving, setSaving] = useState(false)
  const [refs, setRefs] = useState({}), [formErr, setFormErr] = useState('')
  // Load the dropdown options (classes, students, academic years) when the form opens.
  useEffect(() => {
    if (!show) return
    const needed = [...new Set(cfg.fields.filter(f => f[2] === 'ref').map(f => f[3]))]
    needed.forEach(src => api(REF_SOURCES[src].path).then(r => setRefs(x => ({ ...x, [src]: r.data.items }))).catch(() => setRefs(x => ({ ...x, [src]: [] }))))
  }, [show, cfg.fields])
  const load = useCallback(() => {
    setErr('')
    api(`/school/${cfg.path}?limit=50${q ? `&q=${encodeURIComponent(q)}` : ''}`).then(r => setItems(r.data.items)).catch(e => { setItems([]); setErr(e.message) })
  }, [cfg.path, q])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])
  useEffect(() => { if (user.role === 'SCHOOL_ADMIN') api('/branches').then(r => setBranches(r.data.items)).catch(() => {}) }, [user.role])
  const save = async e => {
    e.preventDefault(); setFormErr('')
    const missing = cfg.fields.find(([k, , , , req]) => req === '*' && (form[k] === undefined || form[k] === ''))
    if (missing) { setFormErr(`${missing[1]} is required.`); return }
    setSaving(true); setErr('')
    try {
      const body = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== ''))
      if (user.role === 'SCHOOL_ADMIN') body.branchId = form.branchId || branches[0]?._id
      await api(`/school/${cfg.path}`, { method: 'POST', body }); setShow(false); setForm({}); load()
    } catch (e2) { setFormErr(e2.message) } finally { setSaving(false) }
  }
  const remove = async id => { if (!confirm('Delete this record?')) return; try { await api(`/school/${cfg.path}/${id}`, { method: 'DELETE' }); load() } catch (e) { setErr(e.message) } }
  const run = async () => {
    const v = prompt(cfg.runAction.prompt); if (!v) return
    try { await api(`/school/${cfg.runAction.path}`, { method: 'POST', body: { [cfg.runAction.bodyKey]: v } }); load() } catch (e) { setErr(e.message) }
  }
  const set = (k, t) => e => setForm({ ...form, [k]: t === 'checkbox' ? e.target.checked : t === 'number' ? Number(e.target.value) : e.target.value })
  return <>
    <PageHeader eyebrow="SCHOOL" title={cfg.title} description={`Manage ${cfg.title.toLowerCase()} for your school.`}
      action={cfg.runAction ? <button className="primary-button" onClick={run}>{cfg.runAction.label}</button> : cfg.fields.length ? <button className="primary-button" onClick={() => { setFormErr(''); setShow(true) }}><Plus size={17} /> Add</button> : null} />
    {err && <div className="form-error">{err}</div>}
    <section className="panel listing-panel">
      <div className="list-toolbar"><div className="search-box list-search"><Search size={16} /><input placeholder="Search..." value={q} onChange={e => setQ(e.target.value)} /></div></div>
      <div className="table-scroll"><table className="data-table"><thead><tr>{cfg.cols.map(c => <th key={c}>{c}</th>)}<th /></tr></thead>
        <tbody>{items.map(it => <tr key={it._id}>{cfg.cols.map(c => <td key={c}>{fmt(it[c])}</td>)}<td>{user.role === 'SCHOOL_ADMIN' && <button className="more-button" onClick={() => remove(it._id)} title="Delete"><Trash2 size={16} /></button>}</td></tr>)}</tbody></table>
        {!items.length && !err && <div className="empty-state">No records yet.</div>}</div>
    </section>
    {show && <div className="modal-backdrop" onClick={() => setShow(false)}><div className="modal-card" style={{ maxHeight: '92vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
      <div className="modal-heading"><div><h2>Add {cfg.title}</h2></div><button className="icon-button" onClick={() => setShow(false)}><X size={19} /></button></div>
      <form onSubmit={save}>
        {branches.length > 1 && <label className="field-label">Branch<select className="plain-input" value={form.branchId || ''} onChange={set('branchId')}>{branches.map(b => <option key={b._id} value={b._id}>{b.name}</option>)}</select></label>}
        {cfg.fields.map(([k, label, type, opts, req]) => <label className="field-label" key={k}><span>{label}{req === '*' && <span style={{ color: '#c65353' }}> *</span>}</span>
          {type === 'ref' ? (refs[opts] === undefined ? <select className="plain-input" disabled><option>Loading…</option></select>
              : refs[opts].length ? <select className="plain-input" value={form[k] || ''} onChange={set(k)}><option value="">Select</option>{refs[opts].map(o => <option key={o._id} value={o._id}>{REF_SOURCES[opts].label(o)}</option>)}</select>
              : <span style={{ fontSize: 11, color: '#c65353', fontWeight: 500 }}>{REF_SOURCES[opts].empty}</span>)
          : type === 'select' ? <select className="plain-input" value={form[k] || ''} onChange={set(k)}><option value="">Select</option>{opts.map(o => <option key={o}>{o}</option>)}</select>
            : type === 'checkbox' ? <input type="checkbox" checked={!!form[k]} onChange={set(k, type)} />
            : <input className="plain-input" type={type} value={form[k] ?? ''} onChange={set(k, type)} />}</label>)}
        {formErr && <div className="form-error" style={{ marginTop: 0 }}>{formErr}</div>}
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setShow(false)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button></div>
      </form></div></div>}
  </>
}
