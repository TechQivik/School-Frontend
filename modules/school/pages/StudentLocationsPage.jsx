// Student home locations & transport assignment: search / filter students, see them on one map (Map / Satellite),
// open a student for the address, latitude / longitude, route, pickup / drop, fee and the assignment history; adjust the pin.
import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../../api/client'
import { mapConfig, loadGoogleMaps, dotIcon, schoolIcon, startPlace, mapTypeOpts, findPlace } from '../../../lib/googleMaps'

const LOC = { CONFIRMED: ['Confirmed', '#16a34a'], PENDING: ['Pending', '#d97706'] }
const day = d => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

export default function StudentLocationsPage() {
  const [f, setF] = useState({ q: '', classId: '', section: '', transport: '', location: '' })
  const [data, setData] = useState(null), [classes, setClasses] = useState([]), [err, setErr] = useState(''), [mapErr, setMapErr] = useState('')
  const [sel, setSel] = useState(null), [hist, setHist] = useState([]), [edit, setEdit] = useState(null), [msg, setMsg] = useState(''), [find, setFind] = useState('')
  const div = useRef(null), map = useRef(null), gm = useRef(null), pins = useRef([]), school = useRef(null), editRef = useRef(null)
  editRef.current = edit

  const load = () => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString()
    api(`/school/transport/student-locations${qs ? '?' + qs : ''}`).then(r => { setData(r.data); setErr('') }).catch(e => setErr(e.message))
  }
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [f]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { api('/school/classes?limit=200').then(r => setClasses(r.data.items || [])).catch(() => {}) }, [])
  useEffect(() => {
    let alive = true
    mapConfig().then(async c => {
      const maps = await loadGoogleMaps(c.googleMapsKey); const start = await startPlace(c)
      if (!alive || !div.current) return
      gm.current = maps; school.current = c.schoolLocation
      map.current = new maps.Map(div.current, { center: { lat: start.lat, lng: start.lng }, zoom: Math.min(start.zoom, 13), ...mapTypeOpts(maps), streetViewControl: false, clickableIcons: false })
      map.current.addListener('click', e => { if (editRef.current) setEdit(x => ({ ...x, lat: +e.latLng.lat().toFixed(6), lng: +e.latLng.lng().toFixed(6) })) })
      setData(d => d ? { ...d } : d)
    }).catch(e => alive && setMapErr(e.message))
    return () => { alive = false }
  }, [])
  useEffect(() => { if (sel) api(`/school/transport/students/${sel.studentId}/history`).then(r => setHist(r.data.items || [])).catch(() => setHist([])); else setHist([]) }, [sel?.studentId]) // eslint-disable-line react-hooks/exhaustive-deps

  const items = data?.items || []
  // markers
  useEffect(() => {
    const maps = gm.current, m = map.current
    if (!maps || !m) return
    pins.current.forEach(p => p.setMap(null)); pins.current = []
    const b = new maps.LatLngBounds(); let n = 0
    if (school.current) { pins.current.push(new maps.Marker({ map: m, position: school.current, title: 'School', icon: schoolIcon(maps) })); b.extend(school.current); n++ }
    for (const it of items) {
      const loc = edit && sel && String(sel.studentId) === String(it.studentId) ? edit : it.location
      if (!loc || loc.lat == null) continue
      const on = sel && String(sel.studentId) === String(it.studentId)
      const mk = new maps.Marker({ map: m, position: { lat: loc.lat, lng: loc.lng }, title: it.name, zIndex: on ? 20 : 1, icon: dotIcon(maps, on ? '#dc2626' : (LOC[it.location?.status]?.[1] || '#2563eb'), it.usesTransport ? 'B' : '') })
      mk.addListener('click', () => setSel(it))
      pins.current.push(mk); b.extend({ lat: loc.lat, lng: loc.lng }); n++
    }
    if (edit && sel && edit.lat != null && !items.some(i => String(i.studentId) === String(sel.studentId) && i.location)) pins.current.push(new maps.Marker({ map: m, position: { lat: edit.lat, lng: edit.lng }, icon: dotIcon(maps, '#dc2626', '') }))
    if (!sel && n > 1) m.fitBounds(b, 50)
  }, [items, sel, edit])
  useEffect(() => { if (sel?.location && map.current) { map.current.setCenter({ lat: sel.location.lat, lng: sel.location.lng }); map.current.setZoom(16) } }, [sel?.studentId]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    try {
      await api(`/school/transport/student-locations/${sel.studentId}`, { method: 'PUT', body: { lat: edit.lat, lng: edit.lng, address: edit.address } })
      setMsg('Location saved.'); setEdit(null); load()
    } catch (e) { setMsg(e.message) }
  }
  const goFind = async () => { const p = await findPlace(find); if (p && map.current) { map.current.setCenter(p); map.current.setZoom(16) } else setMsg(`Could not find "${find}".`) }
  const current = useMemo(() => sel && (items.find(i => String(i.studentId) === String(sel.studentId)) || sel), [sel, items])
  const set = (k, v) => setF(x => ({ ...x, [k]: v }))

  return <div className="page-stack">
    <section className="panel" style={{ padding: 16 }}>
      <h2 style={{ margin: 0 }}>Student locations & transport</h2>
      <p className="muted-line" style={{ margin: '4px 0 12px' }}>Parents confirm their home location in the app (current GPS or picking it on the map). Collecting it is only needed for students who use the school bus.</p>
      <div className="tr-filters">
        <input className="plain-input" placeholder="Search name or admission no" value={f.q} onChange={e => set('q', e.target.value)} />
        <select className="plain-input" value={f.classId} onChange={e => set('classId', e.target.value)}><option value="">All classes</option>{classes.map(c => <option key={c._id} value={c._id}>{c.name}{c.section ? ` - ${c.section}` : ''}</option>)}</select>
        <select className="plain-input" value={f.section} onChange={e => set('section', e.target.value)}><option value="">All sections</option>{(data?.sections || []).map(s => <option key={s} value={s}>{s}</option>)}</select>
        <select className="plain-input" value={f.transport} onChange={e => set('transport', e.target.value)}><option value="">All students</option><option value="yes">Uses school transport</option><option value="no">Does not use transport</option></select>
        <select className="plain-input" value={f.location} onChange={e => set('location', e.target.value)}><option value="">Any location status</option><option value="confirmed">Location confirmed</option><option value="pending">Location pending</option><option value="none">No location yet</option></select>
      </div>
      {data && <p className="muted-line" style={{ margin: '8px 0 0' }}>{data.total} student(s) · {data.withLocation} with a location</p>}
      {err && <div className="form-error">{err}</div>}
    </section>
    <div className="live-bus-grid">
      <section className="panel live-bus-map">
        {mapErr ? <div className="live-bus-nomap"><strong>Map not available</strong><p>{mapErr}</p></div> : <div ref={div} className="live-bus-canvas" data-testid="loc-map" />}
      </section>
      <section className="panel live-bus-list" data-testid="loc-detail">
        {!current ? <p className="muted-line">Choose a student in the list or on the map.</p> : <div className="live-bus-card">
          <h3 style={{ marginTop: 0 }}>{current.name}</h3>
          <dl>
            <dt>Admission no</dt><dd>{current.admissionNo || '—'}</dd>
            <dt>Class</dt><dd>{current.className}{current.section ? ` - ${current.section}` : ''}</dd>
            <dt>Home location</dt><dd>{current.location ? <><span style={{ color: LOC[current.location.status]?.[1] }}>{LOC[current.location.status]?.[0]}</span> · {current.location.source === 'GPS' ? 'by parent (GPS)' : current.location.source === 'ADMIN' ? 'by school' : 'by parent (map)'} {day(current.location.confirmedAt)}</> : 'Not set'}</dd>
            <dt>Address</dt><dd>{current.location?.address || current.address || '—'}</dd>
            <dt>Latitude, longitude</dt><dd>{current.location ? `${current.location.lat}, ${current.location.lng}` : '—'}</dd>
            <dt>Transport</dt><dd>{current.usesTransport ? 'Uses the bus' : current.routeId && current.transportStatus === 'SUSPENDED' ? 'Suspended' : 'Does not use transport'}</dd>
            {current.routeId && <><dt>Route / vehicle</dt><dd>{current.routeName}{current.vehicleNo ? ` · ${current.vehicleNo}` : ''}{current.driverName ? ` · ${current.driverName}` : ''}</dd>
              <dt>Pickup / drop</dt><dd>{current.pickupStop || '—'} / {current.dropStop || '—'}</dd>
              <dt>Transport fee</dt><dd>{current.feeApplicable ? (current.feeAmount ? `₹${current.feeAmount} (own amount)` : 'Route fee') : 'Not applicable (rides free)'}</dd></>}
          </dl>
          {!edit ? <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
            <button type="button" className="secondary-button" onClick={() => { setMsg(''); setEdit({ lat: current.location?.lat ?? null, lng: current.location?.lng ?? null, address: current.location?.address || current.address || '' }) }}>{current.location ? 'Adjust location' : 'Set location'}</button>
            <a className="secondary-button" href={`/school/students?q=${encodeURIComponent(current.admissionNo || current.name)}`}>Edit transport assignment</a>
          </div> : <div className="tr-edit" data-testid="loc-edit">
            <p className="muted-line">Click on the map to place the home. Use Find to jump to an area.</p>
            <div style={{ display: 'flex', gap: 6 }}><input className="plain-input" placeholder="Find an area" value={find} onChange={e => setFind(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); goFind() } }} /><button type="button" className="secondary-button" onClick={goFind}>Find</button></div>
            <input className="plain-input" style={{ marginTop: 6 }} placeholder="Address" value={edit.address} onChange={e => setEdit(x => ({ ...x, address: e.target.value }))} />
            <p className="muted-line">{edit.lat != null ? `${edit.lat}, ${edit.lng}` : 'No place chosen yet.'}</p>
            <div style={{ display: 'flex', gap: 8 }}><button type="button" className="primary-button" disabled={edit.lat == null} onClick={save}>Save location</button><button type="button" className="secondary-button" onClick={() => setEdit(null)}>Cancel</button></div>
          </div>}
          {msg && <p className="muted-line">{msg}</p>}
          <h4 style={{ margin: '14px 0 6px' }}>Transport assignment history</h4>
          {!hist.length ? <p className="muted-line">No changes recorded yet.</p> : <ul className="tr-hist">{hist.map((h, i) => <li key={i}><b>{day(h.at)}</b>{h.by ? ` · ${h.by}` : ''}<br />
            {h.from ? <>{h.from.route} ({h.from.pickupStop || '—'}) → </> : 'Assigned: '}<strong>{h.to?.route}</strong> ({h.to?.pickupStop || '—'}{h.to?.dropStop ? ' / ' + h.to.dropStop : ''}) · {h.to?.status === 'SUSPENDED' ? 'suspended' : 'active'} · fee {h.to?.feeApplicable ? (h.to.feeAmount ? '₹' + h.to.feeAmount : 'route fee') : 'not applicable'}</li>)}</ul>}
        </div>}
      </section>
    </div>
    <section className="panel" style={{ padding: 16 }}>
      <div className="table-scroll"><table className="data-table" data-testid="loc-table"><thead><tr><th>Adm. no</th><th>Student</th><th>Class</th><th>Transport</th><th>Route · pickup / drop</th><th>Home location</th></tr></thead>
        <tbody>{items.map(i => <tr key={i.studentId} onClick={() => { setSel(i); setEdit(null) }} style={{ cursor: 'pointer', background: sel && String(sel.studentId) === String(i.studentId) ? '#eff6ff' : undefined }}>
          <td>{i.admissionNo}</td><td><strong>{i.name}</strong></td><td>{i.className}{i.section ? ` - ${i.section}` : ''}</td>
          <td>{i.usesTransport ? 'Yes' : i.routeId && i.transportStatus === 'SUSPENDED' ? 'Suspended' : 'No'}{i.usesTransport && !i.feeApplicable ? ' · free' : ''}</td>
          <td>{i.routeId ? `${i.routeName} · ${i.pickupStop || '—'} / ${i.dropStop || '—'}` : '—'}</td>
          <td style={{ color: LOC[i.location?.status]?.[1] || '#94a3b8', fontWeight: 600 }}>{i.location ? LOC[i.location.status]?.[0] : 'Not set'}</td></tr>)}
          {data && !items.length && <tr><td colSpan="6" className="muted-line">No students match.</td></tr>}</tbody></table></div>
    </section>
  </div>
}
