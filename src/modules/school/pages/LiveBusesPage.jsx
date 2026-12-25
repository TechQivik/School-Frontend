// Live buses: every route's bus on a Google map, refreshed every 5 seconds.
import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../../api/client'
import { mapConfig, loadGoogleMaps, busIcon, dotIcon, schoolIcon, glide, startPlace, STATUS_TEXT, STATUS_COLOR } from '../../../lib/googleMaps'

const ORDER = { DELAYED: -1, ON_THE_WAY: 0, STARTING: 1, NO_SIGNAL: 2, REACHED_SCHOOL: 3, ENDED: 4, NOT_STARTED: 5 }
const ago = s => s == null ? '—' : s < 60 ? `${s} sec ago` : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`
const time = d => d ? new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '—'

export default function LiveBusesPage() {
  const [items, setItems] = useState(null), [school, setSchool] = useState(null), [err, setErr] = useState(''), [mapErr, setMapErr] = useState('')
  const [sel, setSel] = useState(''), [updated, setUpdated] = useState(null), [report, setReport] = useState(null)
  const mapDiv = useRef(null), map = useRef(null), gm = useRef(null), layers = useRef({ buses: {}, stops: [], line: null, school: null }), fitted = useRef('')

  // data, every 5 s
  useEffect(() => {
    let live = true
    const load = () => api('/school/transport/live').then(r => { if (!live) return; setItems(r.data.items || []); setSchool(r.data.schoolLocation || null); setUpdated(new Date()); setErr('') }).catch(e => live && setErr(e.message))
    load(); const t = setInterval(load, 5000)
    return () => { live = false; clearInterval(t) }
  }, [])
  useEffect(() => { api('/school/transport/punctuality?days=7').then(r => setReport(r.data.items || [])).catch(() => setReport([])) }, [])

  // map, once
  useEffect(() => {
    let live = true
    mapConfig().then(async c => {
      const maps = await loadGoogleMaps(c.googleMapsKey)
      const start = await startPlace(c)   // the school (gate, else its address), else this device
      if (!live || !mapDiv.current) return
      gm.current = maps
      map.current = new maps.Map(mapDiv.current, { center: { lat: start.lat, lng: start.lng }, zoom: start.zoom, mapTypeControl: false, streetViewControl: false, fullscreenControl: true, clickableIcons: false })
      setMapErr(''); setItems(x => x ? [...x] : x)
    }).catch(e => live && setMapErr(e.message))
    return () => { live = false }
  }, [])

  const sorted = useMemo(() => (items || []).slice().sort((a, b) => (ORDER[a.status] ?? 9) - (ORDER[b.status] ?? 9) || String(a.routeName).localeCompare(b.routeName)), [items])
  const current = sorted.find(i => String(i.routeId) === sel) || sorted.find(i => i.bus) || sorted[0]

  // draw
  useEffect(() => {
    const maps = gm.current, m = map.current
    if (!maps || !m || !items) return
    const L = layers.current
    // buses (all routes)
    const seen = new Set()
    for (const it of items) {
      if (!it.bus) continue
      const id = String(it.routeId); seen.add(id)
      const pos = { lat: it.bus.lat, lng: it.bus.lng }, color = STATUS_COLOR[it.status] || '#1d4ed8'
      if (!L.buses[id]) { L.buses[id] = new maps.Marker({ map: m, position: pos, title: `${it.routeName} ${it.vehicleNo || ''}`, zIndex: 10 }); L.buses[id].addListener('click', () => setSel(id)) }
      else glide(L.buses[id], pos)
      L.buses[id].setIcon(busIcon(maps, it.bus.heading, it.status === 'ON_THE_WAY' ? '#1d4ed8' : color))
    }
    for (const id of Object.keys(L.buses)) if (!seen.has(id)) { L.buses[id].setMap(null); delete L.buses[id] }
    // chosen route: stops + path
    L.stops.forEach(s => s.setMap(null)); L.stops = []
    if (L.line) { L.line.setMap(null); L.line = null }
    if (current) {
      const passed = new Set((current.passedStops || []).map(s => s.toLowerCase()))
      ;(current.stopPoints || []).forEach(p => {
        const n = (current.stops || []).findIndex(s => s.toLowerCase() === p.name.toLowerCase()) + 1
        L.stops.push(new maps.Marker({ map: m, position: { lat: p.lat, lng: p.lng }, title: p.name, icon: dotIcon(maps, passed.has(p.name.toLowerCase()) ? '#94a3b8' : '#16a34a', n > 0 ? String(n) : '') }))
      })
      if (current.path?.length > 1) L.line = new maps.Polyline({ map: m, path: current.path.map(([lat, lng]) => ({ lat, lng })), strokeColor: '#1d4ed8', strokeOpacity: 0.7, strokeWeight: 4 })
    }
    if (school && !L.school) L.school = new maps.Marker({ map: m, position: school, title: 'School', icon: schoolIcon(maps) })
    // fit once per chosen route
    const key = current ? String(current.routeId) : 'all'
    if (fitted.current !== key) {
      const b = new maps.LatLngBounds(); let n = 0
      const add = p => { if (p) { b.extend(p); n++ } }
      Object.values(L.buses).forEach(x => add(x.getPosition()))
      ;(current?.stopPoints || []).forEach(p => add({ lat: p.lat, lng: p.lng }))
      add(school)
      if (n > 1) m.fitBounds(b, 60); else if (n === 1) { m.setCenter(b.getCenter()); m.setZoom(15) }
      if (n) fitted.current = key
    }
  }, [items, current, school])

  const running = sorted.filter(i => ['ON_THE_WAY', 'STARTING', 'NO_SIGNAL'].includes(i.status)).length

  return <div className="page-stack">
    <section className="panel" style={{ padding: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div><h2 style={{ margin: 0 }}>Live buses</h2><p className="muted-line" style={{ margin: '4px 0 0' }}>{items ? `${running} running · ${sorted.length} route(s)` : 'Loading…'}{updated ? ` · updated ${updated.toLocaleTimeString('en-IN')}` : ''} · refreshes every 5 seconds</p></div>
      </div>
      {err && <div className="form-error" style={{ marginTop: 10 }}>{err}</div>}
    </section>
    <div className="live-bus-grid">
      <section className="panel live-bus-map">
        {mapErr ? <div className="live-bus-nomap"><strong>Map not available</strong><p>{mapErr}</p></div> : <div ref={mapDiv} className="live-bus-canvas" data-testid="live-map" />}
      </section>
      <section className="panel live-bus-list">
        {current && <div className="live-bus-card">
          <span className="live-pill" style={{ background: (STATUS_COLOR[current.status] || '#64748b') + '22', color: STATUS_COLOR[current.status] }}>{STATUS_TEXT[current.status] || current.status}</span>
          <h3>{current.routeName}{current.vehicleNo ? ` · ${current.vehicleNo}` : ''}</h3>
          {current.status === 'DELAYED' && current.due && <div className="live-late">The {current.due.direction === 'TO_SCHOOL' ? 'morning' : 'evening'} trip was due at <b>{current.due.text}</b> ({current.due.lateMin} min ago) and has not started. The driver has been reminded.{current.driverPhone && <> <a href={`tel:${current.driverPhone}`}>Call {current.driverName || 'driver'}</a></>}</div>}
          <dl>
            <dt>Driver</dt><dd>{current.driverName || '—'}{current.driverPhone ? ` · ${current.driverPhone}` : ''}</dd>
            {current.direction && <><dt>Trip</dt><dd>{current.direction === 'TO_SCHOOL' ? 'Morning – to school' : 'Evening – from school'} · started {time(current.startedAt)}</dd></>}
            {current.nextStop && <><dt>Next stop</dt><dd>{current.nextStop}</dd></>}
            {current.schoolEta && <><dt>Reaches school in</dt><dd>{current.schoolEta.minutes} min · {(current.schoolEta.meters / 1000).toFixed(1)} km</dd></>}
            {current.bus && <><dt>Speed</dt><dd>{current.bus.speedKmh != null ? `${current.bus.speedKmh} km/h` : '—'} · last signal {ago(current.bus.ageSec)}</dd></>}
            {current.reachedSchoolAt && <><dt>Reached school</dt><dd>{time(current.reachedSchoolAt)}</dd></>}
            <dt>Stops</dt><dd>{(current.stops || []).map(s => <span key={s} className={`live-stop ${(current.passedStops || []).some(p => p.toLowerCase() === s.toLowerCase()) ? 'passed' : ''} ${(current.stopPoints || []).some(p => p.name.toLowerCase() === s.toLowerCase()) ? '' : 'noplace'}`}>{s}</span>)}{!current.stops?.length && '—'}</dd>
          </dl>
          {(current.stops || []).length > (current.stopPoints || []).length && <p className="muted-line">Stops shown in red have no map place yet. Pin them in Transport → Edit route, or the driver taps "Save stop here" in the app.</p>}
        </div>}
        <h4 style={{ margin: '14px 0 6px' }}>All routes</h4>
        {items && !sorted.length && <p className="muted-line">No transport routes yet. Add one in Transport.</p>}
        {sorted.map(i => <button type="button" key={i.routeId} className={`live-route ${current && String(current.routeId) === String(i.routeId) ? 'on' : ''}`} onClick={() => { setSel(String(i.routeId)) }}>
          <span className="dot" style={{ background: STATUS_COLOR[i.status] }} />
          <span className="nm"><strong>{i.routeName}</strong><small>{STATUS_TEXT[i.status]}{i.status === 'DELAYED' && i.due ? ` (due ${i.due.text})` : ''}{i.nextStop ? ` · next ${i.nextStop}` : ''}</small></span>
          <span className="vn">{i.vehicleNo}</span>
        </button>)}
      </section>
    </div>
    <section className="panel" style={{ padding: 16 }} data-testid="punctuality">
      <h3 style={{ margin: '0 0 4px' }}>Trip punctuality – last 7 days</h3>
      <p className="muted-line" style={{ margin: '0 0 10px' }}>Set each route's start times in Transport → Edit route. Drivers get a reminder 5 and 10 minutes after the start time; the office is alerted at 10 minutes.</p>
      {!report ? <p className="muted-line">Loading…</p> : !report.length ? <p className="muted-line">No routes yet.</p> :
        <div className="table-scroll"><table className="data-table"><thead><tr><th>Route</th><th>Start times</th><th>Trips</th><th>On time</th><th>Late</th><th>Missed</th><th>Avg. delay</th><th>Reminders sent</th></tr></thead>
          <tbody>{report.map(r => <tr key={r.routeId}>
            <td><strong>{r.routeName}</strong>{r.vehicleNo ? ` · ${r.vehicleNo}` : ''}<br /><small className="muted-line">{r.driverName}</small></td>
            <td>{r.morningStart || r.eveningStart ? `${r.morningStart ? 'Morning ' + r.morningStart : ''}${r.morningStart && r.eveningStart ? ' · ' : ''}${r.eveningStart ? 'Evening ' + r.eveningStart : ''}` : <span className="muted-line">Not set</span>}</td>
            <td>{r.trips}</td><td style={{ color: '#16a34a', fontWeight: 700 }}>{r.onTime}</td><td style={{ color: r.late ? '#d97706' : undefined, fontWeight: 700 }}>{r.late}</td>
            <td style={{ color: r.missed ? '#dc2626' : undefined, fontWeight: 700 }}>{r.missed}</td><td>{r.avgLateMin == null ? '—' : `${r.avgLateMin} min`}</td><td>{r.reminders}</td>
          </tr>)}</tbody></table></div>}
    </section>
  </div>
}
