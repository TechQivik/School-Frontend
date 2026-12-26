// Transport settings: arrival alert time, repeat interval, GPS interval, pickup messages, home-location collection.
import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { Modal, ErrorBox, OkBox } from '../../components/common/ui'

export default function TransportSettingsPanel({ onClose }) {
  const [v, setV] = useState(null), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => { api('/school/transport/settings').then(r => setV(r.data.settings)).catch(e => setErr(e.message)) }, [])
  const set = (k, x) => setV(s => ({ ...s, [k]: x }))
  const save = async e => {
    e.preventDefault(); setBusy(true); setErr(''); setOk('')
    try { const r = await api('/school/transport/settings', { method: 'PUT', body: v }); setV(r.data.settings); setOk(r.message) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const num = (k, label, hint, min, max) => <label className="field-label"><span>{label}</span>
    <input className="plain-input" type="number" min={min} max={max} value={v[k] ?? ''} onChange={e => set(k, e.target.value === '' ? '' : Number(e.target.value))} />
    <small className="muted-line">{hint}</small></label>
  const yes = (k, label) => <label className="tr-check"><input type="checkbox" checked={!!v[k]} onChange={e => set(k, e.target.checked)} /> {label}</label>
  return <Modal title="Transport settings" subtitle="Used by every route and the driver / parent apps" onClose={onClose}>
    {!v ? <p className="muted-line">{err || 'Loading…'}</p> : <form onSubmit={save} className="form-grid" data-testid="transport-settings">
      {num('alertMinutes', 'Arrival alert (minutes before the stop)', 'Parents get "School Bus Arriving Soon" when the bus is about this far away. Usually 10.', 2, 60)}
      {num('repeatMinutes', 'Repeat the alert every (minutes)', 'Until the parent taps OK. Usually 2.', 1, 15)}
      {num('maxReminders', 'Most reminders per alert', 'Stops repeating after this many, or when the bus arrives.', 0, 30)}
      {num('gpsIntervalSec', 'Driver location update (seconds)', 'How often the driver\'s phone sends its location. 5 is accurate; higher saves battery.', 3, 60)}
      {yes('notifyPickup', 'Tell parents when their child is picked up / dropped / missed')}
      {yes('collectLocation', 'Ask parents of bus students to confirm their home location in the app')}
      <ErrorBox msg={err} /><OkBox msg={ok} />
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}><button type="button" className="secondary-button" onClick={onClose}>Close</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button></div>
    </form>}
  </Modal>
}
