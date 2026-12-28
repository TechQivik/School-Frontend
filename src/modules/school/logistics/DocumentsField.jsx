// Documents with expiry dates (insurance, permit, fitness, pollution … / licence, police verification …) for the Logistics forms.
import { Plus, Trash2 } from 'lucide-react'

const VEHICLE = [['RC', 'Registration (RC)'], ['INSURANCE', 'Insurance'], ['PERMIT', 'Permit'], ['FITNESS', 'Fitness certificate'], ['POLLUTION', 'Pollution (PUC)'], ['ROAD_TAX', 'Road tax'], ['OTHER', 'Other']]
const STAFF = [['DRIVING_LICENCE', 'Driving licence'], ['POLICE_VERIFICATION', 'Police verification'], ['MEDICAL', 'Medical fitness'], ['ID_PROOF', 'ID proof'], ['BADGE', 'Badge'], ['OTHER', 'Other']]
const day = v => (v ? String(v).slice(0, 10) : '')
const today = () => new Date().toISOString().slice(0, 10)

function Docs({ values, setValues, types, title }) {
  const rows = values.documents || []
  const set = (i, k, v) => setValues(s => ({ ...s, documents: (s.documents || []).map((r, j) => (j === i ? { ...r, [k]: v } : r)) }))
  const add = () => setValues(s => ({ ...s, documents: [...(s.documents || []), { type: types[1]?.[0] || types[0][0], number: '', expiresOn: '' }] }))
  const del = i => setValues(s => ({ ...s, documents: (s.documents || []).filter((_, j) => j !== i) }))
  return <div className="field-label" data-testid="docs-field">
    <span>{title}</span>
    <div style={{ display: 'grid', gap: 8 }}>
      {rows.map((r, i) => {
        const expired = r.expiresOn && day(r.expiresOn) < today()
        return <div key={i} className="lg-doc-row">
          <select className="plain-input" value={r.type} onChange={e => set(i, 'type', e.target.value)} aria-label="Document">{types.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <input className="plain-input" placeholder="Number" value={r.number || ''} onChange={e => set(i, 'number', e.target.value)} />
          <input className="plain-input" type="date" title="Expiry date" aria-label="Expiry date" value={day(r.expiresOn)} onChange={e => set(i, 'expiresOn', e.target.value)} style={expired ? { borderColor: '#c53030', color: '#c53030' } : undefined} />
          <button type="button" className="icon-button" title="Remove" onClick={() => del(i)}><Trash2 size={16} /></button>
        </div>
      })}
      <button type="button" className="secondary-button" style={{ justifySelf: 'start', height: 34 }} onClick={add}><Plus size={15} /> Add document</button>
    </div>
  </div>
}
export const VehicleDocuments = props => <Docs {...props} types={VEHICLE} title="Documents (expiry alerts are sent before these dates)" />
export const StaffDocuments = props => <Docs {...props} types={STAFF} title="Other documents (police verification, medical …)" />
