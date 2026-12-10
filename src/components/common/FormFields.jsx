import { REF_SOURCES } from '../../modules/school/moduleConfig'
import { normText, toTimeInput } from '../../utils/format'
const toInput = (v, type) => (type === 'date' && typeof v === 'string' ? v.slice(0, 10) : v ?? '')
const Req = ({ r }) => r === '*' ? <span style={{ color: '#c65353' }}> *</span> : null

function Input({ f, value, onChange, lookups }) {
  const [, , type, opts] = f
  if (type === 'ref') {
    const items = lookups[opts]
    if (items === undefined) return <select className="plain-input" disabled><option>Loading…</option></select>
    if (!items.length) return <span style={{ fontSize: 11, color: '#c65353', fontWeight: 500 }}>{REF_SOURCES[opts].empty}</span>
    return <select className="plain-input" value={value ?? ''} onChange={e => onChange(e.target.value)}><option value="">Select</option>{items.map(o => <option key={o._id} value={o._id}>{REF_SOURCES[opts].label(o)}</option>)}</select>
  }
  if (type === 'select') return <select className="plain-input" value={value ?? ''} onChange={e => onChange(e.target.value)}><option value="">Select</option>{opts.map(o => <option key={o}>{o}</option>)}</select>
  if (type === 'checkbox') return <input type="checkbox" style={{ width: 20, height: 20 }} checked={!!value} onChange={e => onChange(e.target.checked)} />
  if (type === 'number') return <input className="plain-input" type="number" value={value ?? ''} onChange={e => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
  if (type === 'time') return <input className="plain-input" type="time" value={toTimeInput(value)} onChange={e => onChange(e.target.value)} />
  return <input className="plain-input" type={type === 'date' ? 'date' : 'text'} value={toInput(value, type)} onChange={e => onChange(type === 'date' ? e.target.value : normText(f[0], e.target.value))} />
}

export default function FormFields({ fields, values, setValues, lookups }) {
  const set = (k, v) => setValues(s => ({ ...s, [k]: v }))
  return fields.map(f => {
    const [key, label, type, opts, req] = f
    if (type === 'hidden') return null
    if (type === 'custom') { const Custom = opts; return <Custom key={key} values={values} setValues={setValues} lookups={lookups} /> }
    if (type === 'lines') {
      const rows = values[key] || []
      const setRow = (i, k, v) => set(key, rows.map((r, j) => j === i ? { ...r, [k]: v } : r))
      return <div className="field-label" key={key}><span>{label}</span>
        {rows.map((r, i) => <div key={i} style={{ display: 'grid', gridTemplateColumns: `repeat(${opts.length},1fr) auto`, gap: 6, alignItems: 'center' }}>
          {opts.map(sf => <Input key={sf[0]} f={sf} value={r[sf[0]]} onChange={v => setRow(i, sf[0], v)} lookups={lookups} />)}
          <button type="button" className="icon-button" title="Remove row" onClick={() => set(key, rows.filter((_, j) => j !== i))}>✕</button></div>)}
        <button type="button" className="secondary-button" style={{ height: 34 }} onClick={() => set(key, [...rows, {}])}>+ Add row</button>
      </div>
    }
    return <label className="field-label" key={key}><span>{label}<Req r={req} /></span><Input f={f} value={values[key]} onChange={v => set(key, v)} lookups={lookups} /></label>
  })
}
