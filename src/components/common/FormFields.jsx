import { REF_SOURCES } from '../../modules/school/moduleConfig'
import { normText, toTimeInput } from '../../utils/format'
import { label } from './ui'
import DatePicker from './DatePicker'

// field = [key, label, type, opts, required, showIf?]
//   type: text | number | date | month | time | select | checkbox | ref | multiRef | uniqueRef | lines | hidden | custom
//   select opts: ['A','B'] or [['VALUE','Shown text'], ...]     showIf: values => boolean (field is hidden when false)
const toInput = (v, type) => ((type === 'date') && typeof v === 'string' ? v.slice(0, 10) : v ?? '')
const Req = ({ r }) => r === '*' ? <span style={{ color: '#c65353' }}> *</span> : null
const pair = o => Array.isArray(o) ? o : [o, label(o)]

function Input({ f, value, onChange, lookups, excludedValues = [] }) {
  const [key, , type, opts] = f
  if (type === 'ref' || type === 'uniqueRef') {
    const src = REF_SOURCES[opts], items = lookups[opts]
    if (items === undefined) return <select className="plain-input" disabled><option>Loading…</option></select>
    if (!items.length) return <span style={{ fontSize: 11, color: '#c65353', fontWeight: 500 }}>{src.empty}</span>
    const val = src.value || (o => o._id)
    return <select className="plain-input" value={value ?? ''} onChange={e => onChange(e.target.value)}><option value="">Select</option>
      {value && !items.some(o => val(o) === value) && <option value={value}>{value}</option>}
      {items.filter(o => type !== 'uniqueRef' || !excludedValues.includes(val(o)) || val(o) === value).map(o => <option key={val(o)} value={val(o)}>{src.label(o)}</option>)}</select>
  }
  if (type === 'multiRef') {
    const src = REF_SOURCES[opts], items = lookups[opts]
    if (items === undefined) return <select className="plain-input" disabled><option>Loading…</option></select>
    if (!items.length) return <span style={{ fontSize: 11, color: '#c65353', fontWeight: 500 }}>{src.empty}</span>
    const val = src.value || (o => o._id)
    return <select className="plain-input" multiple size={Math.min(Math.max(items.length, 3), 6)} value={Array.isArray(value) ? value : []}
      onChange={e => onChange(Array.from(e.target.selectedOptions, option => option.value))}>
      {items.map(o => <option key={val(o)} value={val(o)}>{src.label(o)}</option>)}</select>
  }
  if (type === 'select') {
    const list = opts.map(pair)
    return <select className="plain-input" value={value ?? ''} onChange={e => onChange(e.target.value)}><option value="">Select</option>
      {value && !list.some(([v]) => v === value) && <option value={value}>{label(value)}</option>}   {/* keeps an older value that is not in the list any more */}
      {list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
  }
  if (type === 'checkbox') return <input type="checkbox" style={{ width: 20, height: 20 }} checked={!!value} onChange={e => onChange(e.target.checked)} />
  if (type === 'number') return <input className="plain-input" type="number" min="0" value={value ?? ''} onChange={e => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
  if (type === 'time') return <input className="plain-input" type="time" value={toTimeInput(value)} onChange={e => onChange(e.target.value)} />
  if (type === 'month') return <input className="plain-input" type="month" value={value ?? ''} onChange={e => onChange(e.target.value)} />   // calendar month picker -> "2026-12"
  if (type === 'date') return <DatePicker value={toInput(value, type)} onChange={onChange} />
  return <input className="plain-input" type="text" value={toInput(value, type)} onChange={e => onChange(normText(key, e.target.value))} />
}

export default function FormFields({ fields, values, setValues, lookups }) {
  const set = (k, v) => setValues(s => ({ ...s, [k]: v }))
  return fields.map(f => {
    const [key, text, type, opts, req, showIf] = f
    if (type === 'hidden') return null
    if (showIf && !showIf(values)) return null
    if (type === 'custom') { const Custom = opts; return <Custom key={key} values={values} setValues={setValues} lookups={lookups} /> }
    if (type === 'lines') {
      const rows = values[key] || []
      const setRow = (i, k, v) => set(key, rows.map((r, j) => j === i ? { ...r, [k]: v } : r))
      const cols = `repeat(${opts.length},1fr) 32px`
      return <div className="field-label" key={key}><span>{text}</span>
        {rows.length > 0 && <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 6 }}>{opts.map(sf => <span key={sf[0]} style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>{sf[1]}</span>)}<span /></div>}
        {rows.map((r, i) => <div key={i} style={{ display: 'grid', gridTemplateColumns: cols, gap: 6, alignItems: 'center' }}>
          {opts.map(sf => <Input key={sf[0]} f={sf} value={r[sf[0]]} onChange={v => setRow(i, sf[0], v)} lookups={lookups}
            excludedValues={sf[2] === 'uniqueRef' ? rows.filter((_, j) => j !== i).map(row => row[sf[0]]) : []} />)}
          <button type="button" className="icon-button" title="Remove row" onClick={() => set(key, rows.filter((_, j) => j !== i))}>✕</button></div>)}
        <button type="button" className="secondary-button" style={{ height: 34 }} onClick={() => set(key, [...rows, {}])}>+ Add row</button>
      </div>
    }
    return <label className="field-label" key={key}><span>{text}<Req r={req} /></span><Input f={f} value={values[key]} onChange={v => set(key, v)} lookups={lookups} /></label>
  })
}
