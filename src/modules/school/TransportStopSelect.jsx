// Student form: the bus stop, chosen from the stops of the student's transport route.
export default function TransportStopSelect({ values, setValues, lookups }) {
  if (!values.transportRouteId) return null
  const route = (lookups['transport-routes'] || []).find(r => String(r._id) === String(values.transportRouteId))
  const stops = route?.stops || []
  return <label className="field-label"><span>Bus stop (for live bus tracking and "bus arriving" alerts)</span>
    {stops.length
      ? <select className="plain-input" value={values.transportStop || ''} onChange={e => setValues(v => ({ ...v, transportStop: e.target.value }))}>
          <option value="">Choose the stop</option>
          {stops.map(s => <option key={s} value={s}>{s}</option>)}
          {values.transportStop && !stops.includes(values.transportStop) && <option value={values.transportStop}>{values.transportStop} (not on this route now)</option>}
        </select>
      : <span style={{ fontSize: 11, color: '#c65353', fontWeight: 500 }}>This route has no stops yet. Add them in Transport → Edit route.</span>}
  </label>
}
