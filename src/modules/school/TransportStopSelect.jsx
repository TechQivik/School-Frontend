// Student form: pickup / drop point, chosen from the stops of the student's transport route.
function StopSelect({ values, setValues, lookups, field, label, hint }) {
  if (!values.transportRouteId) return null
  const route = (lookups['transport-routes'] || []).find(r => String(r._id) === String(values.transportRouteId))
  const stops = route?.stops || []
  return <label className="field-label"><span>{label}</span>
    {stops.length
      ? <select className="plain-input" value={values[field] || ''} onChange={e => setValues(v => ({ ...v, [field]: e.target.value }))}>
          <option value="">{hint}</option>
          {stops.map(s => <option key={s} value={s}>{s}</option>)}
          {values[field] && !stops.includes(values[field]) && <option value={values[field]}>{values[field]} (not on this route now)</option>}
        </select>
      : <span style={{ fontSize: 11, color: '#c65353', fontWeight: 500 }}>This route has no stops yet. Add them in Transport → Edit route.</span>}
  </label>
}
export default function TransportStopSelect(props) {
  return <StopSelect {...props} field="transportStop" label="Pickup point (morning – for live tracking and arrival alerts)" hint="Choose the stop" />
}
export function TransportDropStopSelect(props) {
  return <StopSelect {...props} field="transportDropStop" label="Drop point (evening)" hint="Same as pickup point" />
}
