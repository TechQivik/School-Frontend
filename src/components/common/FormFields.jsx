import { useState } from 'react'
import { REF_SOURCES } from '../../modules/school/moduleConfig'
import { normText, toTimeInput } from '../../utils/format'
import { label, useTenant } from './ui'
import DatePicker from './DatePicker'

// field = [key, label, type, opts, required, showIf?]
//   type: text | number | date | month | time | select | checkbox | ref | multiRef | uniqueRef | lines | hidden | custom
//   select opts: ['A','B'] or [['VALUE','Shown text'], ...]     showIf: values => boolean (field is hidden when false)
const toInput = (v, type) => {
  if (type === 'date' && typeof v === 'string') return v.slice(0, 10)
  if (type === 'datetime' && v) {
    const date = new Date(v)
    if (!Number.isNaN(date.getTime())) {
      const pad = number => String(number).padStart(2, '0')
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
    }
  }
  return v ?? ''
}
const Req = ({ r }) => r === '*' ? <span style={{ color: '#c65353' }}> *</span> : null
const pair = o => Array.isArray(o) ? o : [o, label(o)]

function MultiRefPicker({ source, sourceKey, items, value, onChange }) {
  const [query, setQuery] = useState('')
  const getValue = source.value || (item => item._id)
  const selected = (Array.isArray(value) ? value : value ? [value] : []).map(item => String(item?._id || item))
  const search = query.trim().toLowerCase()
  const visible = items.filter(item => {
    const board = String(item.board || '').toLowerCase()
    return (!source.filter || source.filter(item)) && `${source.label(item)} ${board}`.toLowerCase().includes(search)
  })
  const groups = sourceKey === 'classes'
    ? [...visible.reduce((map, item) => {
      const board = item.board || 'Board not set'
      map.set(board, [...(map.get(board) || []), item])
      return map
    }, new Map())]
    : [['', visible]]
  const toggle = item => {
    const id = String(getValue(item))
    onChange(selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id])
  }
  const selectVisible = () => {
    const ids = visible.map(item => String(getValue(item)))
    onChange([...new Set([...selected, ...ids])])
  }

  return <div style={{ border: '1px solid #d5deea', borderRadius: 9, padding: 10, background: '#fff' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
      <strong style={{ fontSize: 12, color: '#334155' }}>{selected.length ? `${selected.length} selected` : 'Choose one or more classes'}</strong>
      <div style={{ display: 'flex', gap: 10 }}>
        <button type="button" onClick={selectVisible} disabled={!visible.length} style={{ border: 0, padding: 0, background: 'none', color: '#315fbd', fontSize: 12, cursor: 'pointer' }}>Select visible</button>
        <button type="button" onClick={() => onChange([])} disabled={!selected.length} style={{ border: 0, padding: 0, background: 'none', color: '#315fbd', fontSize: 12, cursor: selected.length ? 'pointer' : 'default' }}>Clear</button>
      </div>
    </div>
    <input className="plain-input" type="search" placeholder={sourceKey === 'classes' ? 'Search class or board…' : 'Search…'} value={query} onChange={event => setQuery(event.target.value)} />
    <div style={{ maxHeight: 190, overflowY: 'auto', marginTop: 8, borderTop: '1px solid #edf1f6' }}>
      {!visible.length && <div style={{ padding: 10, color: '#64748b', fontSize: 12 }}>No matching options.</div>}
      {groups.map(([group, options]) => <div key={group || 'options'}>
        {group && <div style={{ position: 'sticky', top: 0, padding: '6px 8px', background: '#f4f7fb', color: '#475569', fontSize: 11, fontWeight: 700 }}>{group}</div>}
        {options.map(item => {
          const id = String(getValue(item))
          return <label key={id} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '7px 8px', cursor: 'pointer', fontSize: 13 }}>
            <input type="checkbox" checked={selected.includes(id)} onChange={() => toggle(item)} />
            <span>{source.label(item)}</span>
          </label>
        })}
      </div>)}
    </div>
  </div>
}

function Input({ f, value, onChange, lookups, excludedValues = [], classId, minDate, maxDate, values }) {
  const [key, , type, opts] = f
  if (type === 'classByGrade') {
    const src = REF_SOURCES[opts], items = lookups[opts]
    const gradeKey = input => String(input || '').toLowerCase().replace(/\b(std|standard|grade|class)\b/g, '').replace(/(\d+)(st|nd|rd|th)\b/g, '$1').replace(/[^a-z0-9]/g, '')
    if (items === undefined) return <select className="plain-input" disabled><option>Loading…</option></select>
    const grade = gradeKey(values?.appliedClass)
    const available = items.filter(item => grade && gradeKey(item.name) === grade)
    return <select className="plain-input" value={value ?? ''} onChange={event => onChange(event.target.value)}>
      <option value="">Select class / section</option>
      {available.map(item => <option key={item._id} value={item._id}>{src.label(item)}</option>)}
    </select>
  }
  if (type === 'ref' || type === 'uniqueRef') {
    const src = REF_SOURCES[opts], items = lookups[opts]
    if (items === undefined) return <select className="plain-input" disabled><option>Loading…</option></select>
    if (!items.length) return <span style={{ fontSize: 11, color: '#c65353', fontWeight: 500 }}>{src.empty}</span>
    const val = src.value || (o => o._id)
    return <select className="plain-input" value={value ?? ''} onChange={e => onChange(e.target.value)}><option value="">Select</option>
      {value && !items.some(o => val(o) === value) && <option value={value}>{value}</option>}
      {items.filter(o => (!src.filter || src.filter(o)) && (type !== 'uniqueRef' || !excludedValues.includes(val(o)) || val(o) === value)).map(o => <option key={val(o)} value={val(o)}>{src.label(o)}</option>)}</select>
  }
  if (type === 'classStudent') {   // students of the class chosen in the form's classId field (active students only)
    const src = REF_SOURCES[opts], items = lookups[opts]
    if (!classId) return <select className="plain-input" disabled><option>Choose a class first</option></select>
    if (items === undefined) return <select className="plain-input" disabled><option>Loading…</option></select>
    const available = items.filter(item => String(item.classId?._id || item.classId || '') === String(classId) && (item.status || 'ACTIVE') === 'ACTIVE')
    if (!available.length && !value) return <span style={{ fontSize: 11, color: '#c65353', fontWeight: 500 }}>No active students in this class.</span>
    return <select className="plain-input" value={value ?? ''} onChange={event => onChange(event.target.value)}><option value="">Select student</option>
      {value && !available.some(item => item._id === value) && <option value={value}>{src.label(items.find(item => item._id === value) || { name: value })}</option>}
      {available.map(item => <option key={item._id} value={item._id}>{src.label(item)}</option>)}</select>
  }
  if (type === 'classSubject') {
    const src = REF_SOURCES[opts], items = lookups[opts]
    if (!classId) return <select className="plain-input" disabled><option>Choose a class first</option></select>
    if (items === undefined) return <select className="plain-input" disabled><option>Loading…</option></select>
    const available = items.filter(item => String(item.classId?._id || item.classId || '') === String(classId) && (!excludedValues.includes(item._id) || item._id === value))
    return <select className="plain-input" value={value ?? ''} onChange={event => onChange(event.target.value)}><option value="">Select subject</option>
      {value && !available.some(item => item._id === value) && <option value={value}>{src.label(items.find(item => item._id === value) || { name: value })}</option>}
      {available.map(item => <option key={item._id} value={item._id}>{src.label(item)}</option>)}</select>
  }
  if (type === 'multiRef') {
    const src = REF_SOURCES[opts], items = lookups[opts]
    if (items === undefined) return <select className="plain-input" disabled><option>Loading…</option></select>
    if (!items.length) return <span style={{ fontSize: 11, color: '#c65353', fontWeight: 500 }}>{src.empty}</span>
    return <MultiRefPicker source={src} sourceKey={opts} items={items} value={value} onChange={onChange} />
  }
  if (type === 'select') {
    const list = opts.map(pair)
    return <select className="plain-input" value={value ?? ''} onChange={e => onChange(e.target.value)}><option value="">Select</option>
      {value && !list.some(([v]) => v === value) && <option value={value}>{label(value)}</option>}   {/* keeps an older value that is not in the list any more */}
      {list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
  }
  if (type === 'multiSelect') {
    const selected = Array.isArray(value) ? value : []
    return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {opts.map(option => {
        const [optionValue, optionLabel] = pair(option)
        const checked = selected.includes(optionValue)
        return <label key={optionValue} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 10px', border: '1px solid #d5deea', borderRadius: 8, cursor: 'pointer' }}>
          <input type="checkbox" checked={checked} onChange={() => onChange(checked ? selected.filter(item => item !== optionValue) : [...selected, optionValue])} />
          {optionLabel}
        </label>
      })}
    </div>
  }
  if (type === 'checkbox') return <input type="checkbox" style={{ width: 20, height: 20 }} checked={!!value} onChange={e => onChange(e.target.checked)} />
  if (type === 'number') return <input className="plain-input" type="number" min="0" value={value ?? ''} onChange={e => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
  if (type === 'password') return <input className="plain-input" type="password" autoComplete="new-password" value={value ?? ''} onChange={e => onChange(e.target.value)} />
  if (type === 'textarea') return <textarea className="plain-input" rows={3} value={value ?? ''} onChange={e => onChange(e.target.value)} style={{ resize: 'vertical', minHeight: 72 }} />
  if (type === 'time') return <input className="plain-input" type="time" value={toTimeInput(value)} onChange={e => onChange(e.target.value)} />
  if (type === 'datetime') return <input className="plain-input" type="datetime-local" value={toInput(value, type)} onChange={e => onChange(e.target.value)} />
  if (type === 'month') return <input className="plain-input" type="month" value={value ?? ''} onChange={e => onChange(e.target.value)} />   // calendar month picker -> "2026-12"
  if (type === 'date') return <DatePicker value={toInput(value, type)} onChange={onChange} min={minDate} max={maxDate} />
  return <input className="plain-input" type="text" value={toInput(value, type)} onChange={e => onChange(normText(key, e.target.value))} />
}

export default function FormFields({ fields, values, setValues, lookups }) {
  const tenant = useTenant()
  // a dropdown from an add-on module the school does not have (e.g. Vehicle from Transport Logistics) is left out
  const missingModule = src => REF_SOURCES[src]?.module && tenant && !(tenant.modules || []).includes(REF_SOURCES[src].module)
  const set = (k, v) => setValues(s => {
    const next = { ...s, [k]: v }
    if (k === 'appliedClass') {
      const selected = (lookups.classes || []).find(item => String(item._id) === String(s.enrollClassId))
      if (selected && String(selected.name).replace(/\D/g, '') !== String(v).replace(/\D/g, '')) next.enrollClassId = ''
    }
    if (k === 'classId' && Array.isArray(s.schedule) && s.schedule.length) {
      const subjects = lookups.subjects || []
      next.schedule = s.schedule.map(row => subjects.some(subject => String(subject.classId?._id || subject.classId || '') === String(v) && String(subject._id) === String(row.subjectId)) ? row : { ...row, subjectId: '' })
    }
    return next
  })
  return fields.map(f => {
    const [key, text, type, opts, req, showIf] = f
    if (type === 'hidden') return null
    if (showIf && !showIf(values)) return null
    if (type === 'ref' && missingModule(opts)) return null
    if (type === 'custom') { const Custom = opts; return <Custom key={key} values={values} setValues={setValues} lookups={lookups} /> }
    if (type === 'multiRef') return <div className="field-label" key={key}>
      <span>{text}<Req r={req} /></span>
      <Input f={f} value={values[key]} onChange={v => set(key, v)} lookups={lookups} />
    </div>
    if (type === 'lines') {
      const rows = values[key] || []
      const setRow = (i, k, v) => set(key, rows.map((r, j) => j === i ? { ...r, [k]: v } : r))
      const cols = `repeat(${opts.length},1fr) 32px`
      return <div className="field-label" key={key}><span>{text}</span>
        {rows.length > 0 && <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 6 }}>{opts.map(sf => <span key={sf[0]} style={{ fontSize: 11, fontWeight: 700, color: '#64748b' }}>{sf[1]}</span>)}<span /></div>}
        {rows.map((r, i) => <div key={i} style={{ display: 'grid', gridTemplateColumns: cols, gap: 6, alignItems: 'center' }}>
          {opts.map(sf => <Input key={sf[0]} f={sf} value={r[sf[0]]} onChange={v => setRow(i, sf[0], v)} lookups={lookups} classId={values.classId} values={values} minDate={sf[2] === 'date' && values.startDate ? values.startDate : undefined} maxDate={sf[2] === 'date' && values.endDate ? values.endDate : undefined}
            excludedValues={['uniqueRef', 'classSubject'].includes(sf[2]) ? rows.filter((_, j) => j !== i).map(row => row[sf[0]]) : []} />)}
          <button type="button" className="icon-button" title="Remove row" onClick={() => set(key, rows.filter((_, j) => j !== i))}>✕</button></div>)}
        <button type="button" className="secondary-button" style={{ height: 34 }} onClick={() => set(key, [...rows, {}])}>+ Add row</button>
      </div>
    }
    return <label className="field-label" key={key}><span>{text}<Req r={req} /></span><Input f={f} value={values[key]} onChange={v => set(key, v)} lookups={lookups} classId={values.classId} values={values} /></label>
  })
}
