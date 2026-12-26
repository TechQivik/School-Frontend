import { useEffect, useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { api } from '../../api/client'
import { useConfirm } from '../../components/common/ConfirmProvider'
import { REF_SOURCES } from './moduleConfig'

const normalizeHeader = value => String(value).trim().toLowerCase().replace(/[^a-z0-9]/g, '')

function csvHeader(field) {
  if (field[0] === 'classId') return 'Class'
  if (field[0] === 'classIds') return 'Classes'
  return field[1]
}

function parseCsv(text, fields) {
  const rows = []
  let row = [], value = '', quoted = false
  const input = text.replace(/^\uFEFF/, '')
  for (let index = 0; index < input.length; index++) {
    const char = input[index]
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') { value += '"'; index++ }
      else if (char === '"') quoted = false
      else value += char
    } else if (char === '"' && value === '') quoted = true
    else if (char === ',') { row.push(value); value = '' }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index++
      row.push(value); value = ''
      if (row.some(cell => cell.trim())) rows.push(row)
      row = []
    } else value += char
  }
  if (quoted) throw new Error('The CSV file has an unclosed quoted value.')
  row.push(value)
  if (row.some(cell => cell.trim())) rows.push(row)
  if (!rows.length) throw new Error('The CSV file is empty.')
  const headers = rows[0].map(header => header.trim())
  if (!headers[0] || new Set(headers).size !== headers.length) throw new Error('CSV column names must be present and unique.')
  const fieldHeaders = new Map()
  for (const field of fields) {
    fieldHeaders.set(normalizeHeader(field[0]), field[0])
    fieldHeaders.set(normalizeHeader(csvHeader(field)), field[0])
  }
  const mappedHeaders = headers.map(header => fieldHeaders.get(normalizeHeader(header)) || header)
  if (new Set(mappedHeaders).size !== mappedHeaders.length) throw new Error('CSV contains duplicate columns for the same field.')
  return rows.slice(1).map((cells, index) => {
    if (cells.length > headers.length) throw new Error(`Row ${index + 2} has more values than the header.`)
    return { line: index + 2, values: Object.fromEntries(mappedHeaders.map((header, i) => [header, (cells[i] || '').trim()])) }
  }).filter(row => Object.values(row.values).some(Boolean))
}

function matchLookup(raw, key, lookups) {
  if (!raw) return ''
  const items = lookups[key] || []
  const source = REF_SOURCES[key]
  const getValue = source.value || (item => item._id)
  const exactId = items.find(item => String(getValue(item)) === raw)
  if (exactId) return String(getValue(exactId))
  let matches = items.filter(item => String(source.label(item)).trim().toLowerCase() === raw.toLowerCase())
  // students can also be given by admission number or by plain name
  if (!matches.length && key.startsWith('students')) {
    const v = raw.trim().toLowerCase()
    matches = items.filter(item => String(item.admissionNo || '').trim().toLowerCase() === v)
    if (!matches.length) matches = items.filter(item => String(item.name || '').trim().toLowerCase() === v)
  }
  if (matches.length === 1) return String(getValue(matches[0]))
  if (matches.length > 1) throw new Error(`"${raw}" matches multiple ${key}; use its ID instead.`)
  throw new Error(`"${raw}" was not found in ${key}. Use an exact name or ID.`)
}

function parseField(raw, field, lookups) {
  const [key, , type, options] = field
  if (!raw) return undefined
  if (type === 'number') {
    const number = Number(raw)
    if (!Number.isFinite(number)) throw new Error(`${key} must be a number.`)
    return number
  }
  if (type === 'checkbox') {
    if (/^(true|yes|1)$/i.test(raw)) return true
    if (/^(false|no|0)$/i.test(raw)) return false
    throw new Error(`${key} must be TRUE or FALSE.`)
  }
  if (type === 'select') {
    const choice = (options || []).map(option => Array.isArray(option) ? option : [option, option])
      .find(([value, shown]) => String(value).toLowerCase() === raw.toLowerCase() || String(shown).toLowerCase() === raw.toLowerCase())
    if (!choice) throw new Error(`${key} must match one of its listed options.`)
    return choice[0]
  }
  if (type === 'ref' || type === 'uniqueRef') return matchLookup(raw, options, lookups)
  if (type === 'multiRef') return raw.split('|').map(value => value.trim()).filter(Boolean).map(value => matchLookup(value, options, lookups))
  if (type === 'lines') {
    let rows
    try { rows = JSON.parse(raw) } catch { throw new Error(`${key} must be a JSON array.`) }
    if (!Array.isArray(rows)) throw new Error(`${key} must be a JSON array.`)
    return rows.map((row, index) => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error(`${key} item ${index + 1} must be a JSON object.`)
      return Object.fromEntries(options.map(field => [field[0], parseField(row[field[0]] == null ? '' : String(row[field[0]]), field, lookups)]).filter(([, value]) => value !== undefined))
    })
  }
  if (type === 'custom' && key === 'studentIds') {
    let values
    if (raw.startsWith('[')) {
      try { values = JSON.parse(raw) } catch { throw new Error(`${key} must be a JSON array or values separated by |.`) }
      if (!Array.isArray(values)) throw new Error(`${key} must be a JSON array.`)
    } else values = raw.split('|').map(value => value.trim()).filter(Boolean)
    return values.map(value => matchLookup(String(value), 'students-all', lookups))
  }
  return raw
}

export default function BulkImportPanel({ cfg, fields, lookups, branches, ready = true, onComplete, onClose }) {
  const confirm = useConfirm()
  const inputRef = useRef(null)
  const [branchId, setBranchId] = useState(branches[0]?._id || '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failures, setFailures] = useState([])
  const [referenceLists, setReferenceLists] = useState({})
  const [referenceError, setReferenceError] = useState('')
  const referenceKeys = [...new Set(fields.flatMap(field => {
    const candidates = field[2] === 'lines' ? [field, ...field[3]] : [field]
    return candidates.filter(candidate => ['ref', 'multiRef', 'uniqueRef'].includes(candidate[2])).map(candidate => candidate[3])
  }).concat(fields.some(field => field[0] === 'studentIds') ? ['students-all'] : []))]
  const [loadingReferences, setLoadingReferences] = useState(referenceKeys.length > 0)
  const referenceKey = referenceKeys.join('|')
  const activeLookups = { ...lookups, ...referenceLists }

  useEffect(() => {
    let active = true
    setLoadingReferences(referenceKeys.length > 0)
    setReferenceLists({})
    setReferenceError('')
    Promise.all(referenceKeys.map(async key => {
      const items = []
      let page = 1, pages = 1
      while (page <= pages) {
        const response = await api(`${REF_SOURCES[key].path}&page=${page}`)
        items.push(...response.data.items)
        pages = response.data.pagination?.pages || 1
        page++
      }
      return [key, items]
    })).then(entries => {
      if (active) { setReferenceLists(Object.fromEntries(entries)); setLoadingReferences(false) }
    }).catch(error => {
      if (active) { setReferenceError(error.message); setLoadingReferences(false) }
    })
    return () => { active = false }
  }, [referenceKey])

  useEffect(() => { if (!branchId && branches.length) setBranchId(branches[0]._id) }, [branchId, branches])

  const downloadTemplate = () => {
    const header = fields.map(csvHeader).join(',')
    const blob = new Blob([`\uFEFF${header}\r\n`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url; anchor.download = `${cfg.key}-sample.csv`; anchor.click()
    URL.revokeObjectURL(url)
  }

  const upload = async event => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true); setMessage(''); setFailures([])
    try {
      const rows = parseCsv(await file.text(), fields)
      if (!rows.length) throw new Error('Add at least one data row below the CSV headers.')
      if (rows.length > 500) throw new Error('Upload up to 500 records at a time.')
      const prepared = rows.map(({ line, values }) => {
        const body = {}
        for (const field of fields) {
          const parsed = parseField(values[field[0]], field, activeLookups)
          if (parsed !== undefined) body[field[0]] = parsed
        }
        const missing = fields.find(field => field[4] === '*' && (body[field[0]] === undefined || body[field[0]] === '' || (Array.isArray(body[field[0]]) && !body[field[0]].length)))
        if (missing) throw new Error(`Row ${line}: ${missing[1]} is required.`)
        if (cfg.validate) {
          const invalid = cfg.validate(body)
          if (invalid) throw new Error(`Row ${line}: ${invalid}`)
        }
        const payload = cfg.toBody ? cfg.toBody({ ...body }) : body
        if (branches.length && !cfg.branchFromSelection && !cfg.branchFromStudent) {
          if (!branchId) throw new Error('Choose a branch before importing.')
          payload.branchId = branchId
        }
        return { line, payload }
      })

      const confirmation = typeof cfg.confirmImport === 'function' ? cfg.confirmImport(prepared) : cfg.confirmImport
      if (confirmation && !(await confirm(confirmation, { title: cfg.confirmTitle || 'Confirm bulk import', confirmLabel: cfg.confirmLabel || 'Continue', destructive: !!cfg.destructiveImport }))) return
      if (cfg.importRows) {
        const result = await cfg.importRows(prepared, branchId, activeLookups)
        setFailures(result.failures)
        setMessage(`Import finished: ${result.success} added, ${result.failures.length} failed.`)
        if (result.success) onComplete()
        return
      }

      let success = 0
      const errors = []
      for (const record of prepared) {
        try {
          if (cfg.bulkRequest) await cfg.bulkRequest(record.payload)
          else if (cfg.createRequest) await cfg.createRequest(record.payload)
          else await api(`/school/${cfg.path}`, { method: 'POST', body: record.payload })
          success++
        } catch (error) {
          errors.push(`Row ${record.line}: ${error.message}`)
        }
        setMessage(`Imported ${success} of ${prepared.length} records…`)
      }
      setFailures(errors)
      setMessage(`Import finished: ${success} added, ${errors.length} failed.`)
      if (success) onComplete()
    } catch (error) {
      setFailures([error.message])
      setMessage('Import was not started.')
    } finally { setBusy(false) }
  }

  return <section className="panel" style={{ marginBottom: 14, padding: 16 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <div><strong>Bulk CSV upload</strong><div style={{ color: '#64748b', fontSize: 12, marginTop: 4 }}>Use the sample headers. For linked records, enter the exact name shown in the app or its ID. Separate multiple values with |; enter repeating rows as a JSON array.</div></div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="button" className="secondary-button" onClick={downloadTemplate}><Download size={15} /> Download sample CSV</button>
        <button type="button" className="primary-button" disabled={busy || !ready || loadingReferences || !!referenceError} onClick={() => inputRef.current?.click()}><Upload size={15} /> {busy ? 'Importing…' : 'Choose CSV'}</button>
        <button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Close</button>
      </div>
    </div>
    {loadingReferences && <div style={{ marginTop: 10, color: '#64748b', fontSize: 12 }}>Loading linked records…</div>}
    {!ready && <div style={{ marginTop: 10, color: '#64748b', fontSize: 12 }}>Loading people for this attendance type…</div>}
    {referenceError && <div role="alert" style={{ marginTop: 10, color: '#b42318', fontSize: 12 }}>Could not load linked records: {referenceError}</div>}
    {branches.length > 1 && !cfg.branchFromSelection && !cfg.branchFromStudent && <label className="field-label" style={{ maxWidth: 360, marginTop: 12 }}><span>Branch for imported records</span>
      <select className="plain-input" value={branchId} onChange={event => setBranchId(event.target.value)}>{branches.map(branch => <option key={branch._id} value={branch._id}>{branch.name}</option>)}</select>
    </label>}
    <input ref={inputRef} type="file" accept=".csv,text/csv" hidden onChange={upload} />
    {message && <div role="status" style={{ marginTop: 12, fontWeight: 600, fontSize: 13 }}>{message}</div>}
    {!!failures.length && <div style={{ maxHeight: 150, overflowY: 'auto', marginTop: 8, color: '#b42318', fontSize: 12 }}>{failures.map((failure, index) => <div key={`${failure}-${index}`}>{failure}</div>)}</div>}
  </section>
}
