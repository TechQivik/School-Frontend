// Transport route form: the stops in pick-up order, and a Google map to pin each stop's place.
// Click anywhere on the map → choose which stop it is (or type a new stop name). Drag a pin to adjust.
// The driver can also save a stop on the spot from the app ("Save stop here"); both fill the same stopPoints.
// The school gate pin is sent with the route as schoolLocation and kept on the school (used by every route).
import { useEffect, useRef, useState } from 'react'
import { mapConfig, loadGoogleMaps, dotIcon, schoolIcon, startPlace, findPlace, mapTypeOpts } from '../../lib/googleMaps'

const SCHOOL = '__SCHOOL__'
const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase()
const round = p => ({ lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) })

export default function StopPinsPanel({ values, setValues }) {
  const stops = Array.isArray(values.stops) ? values.stops : []
  const points = Array.isArray(values.stopPoints) ? values.stopPoints : []
  const [school, setSchool] = useState(null)          // saved school gate (from the server)
  const gate = values.schoolLocation || school          // pinned now, or saved before
  const [newStop, setNewStop] = useState(''), [active, setActive] = useState(''), [pending, setPending] = useState(null), [pendingName, setPendingName] = useState('')
  const [mapErr, setMapErr] = useState(''), [msg, setMsg] = useState(''), [find, setFind] = useState(''), [ready, setReady] = useState(false)
  const div = useRef(null), map = useRef(null), gm = useRef(null), pins = useRef([]), temp = useRef(null), fitted = useRef(false)
  const live = useRef({}); live.current = { active, stops, points }

  const setPoint = (name, p) => setValues(v => ({ ...v, stopPoints: [...(Array.isArray(v.stopPoints) ? v.stopPoints : []).filter(x => !same(x.name, name)), { name, ...round(p) }] }))
  const setStops = list => setValues(v => ({ ...v, stops: list, stopPoints: (Array.isArray(v.stopPoints) ? v.stopPoints : []).filter(p => list.some(s => same(s, p.name))) }))
  const place = (name, p) => {
    if (name === SCHOOL) { setValues(v => ({ ...v, schoolLocation: round(p) })); setMsg('School gate pinned. Click "Save" to keep it.') }
    else { setPoint(name, p); setMsg(`"${name}" pinned. Click "Save" to keep it.`) }
    setPending(null); setPendingName('')
    // move on to the next stop without a place
    const { stops: st, points: pt } = live.current
    const next = st.find(s => !same(s, name) && !pt.some(x => same(x.name, s)))
    setActive(name === SCHOOL ? '' : next || '')
  }

  // map click: pin the chosen stop, or ask which stop this place is
  const onMapClick = p => {
    const a = live.current.active
    if (a) place(a, p)
    else { setPending(p); setMsg('') }
  }

  useEffect(() => {
    let alive = true
    mapConfig().then(async c => {
      if (alive) setSchool(c.schoolLocation || null)
      const maps = await loadGoogleMaps(c.googleMapsKey)
      if (!alive || !div.current) return
      gm.current = maps
      const firstPin = live.current.points[0]
      const start = c.schoolLocation ? { ...c.schoolLocation, zoom: 15 } : firstPin ? { lat: firstPin.lat, lng: firstPin.lng, zoom: 14 } : await startPlace(c)
      if (!alive || !div.current) return
      map.current = new maps.Map(div.current, { center: { lat: start.lat, lng: start.lng }, zoom: start.zoom, ...mapTypeOpts(maps), streetViewControl: false, clickableIcons: false, draggableCursor: 'crosshair', gestureHandling: 'greedy' })
      map.current.addListener('click', e => onMapClick({ lat: e.latLng.lat(), lng: e.latLng.lng() }))
      setMapErr(''); setReady(true)
    }).catch(e => alive && setMapErr(e.message))
    return () => { alive = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // pins (every render: cheap, keeps the map in step with the list)
  useEffect(() => {
    const maps = gm.current, m = map.current
    if (!maps || !m) return
    pins.current.forEach(p => p.setMap(null)); pins.current = []
    const b = new maps.LatLngBounds(); let n = 0
    points.forEach(p => {
      const i = stops.findIndex(s => same(s, p.name))
      if (i < 0) return
      const mk = new maps.Marker({ map: m, position: { lat: p.lat, lng: p.lng }, title: `${i + 1}. ${p.name}`, draggable: true, icon: dotIcon(maps, same(active, p.name) ? '#dc2626' : '#16a34a', String(i + 1)) })
      mk.addListener('dragend', e => setPoint(p.name, { lat: e.latLng.lat(), lng: e.latLng.lng() }))
      mk.addListener('click', () => setActive(p.name))
      pins.current.push(mk); b.extend({ lat: p.lat, lng: p.lng }); n++
    })
    if (gate) {
      const mk = new maps.Marker({ map: m, position: gate, title: 'School gate', draggable: true, icon: schoolIcon(maps) })
      mk.addListener('dragend', e => setValues(v => ({ ...v, schoolLocation: round({ lat: e.latLng.lat(), lng: e.latLng.lng() }) })))
      pins.current.push(mk); b.extend(gate); n++
    }
    if (temp.current) { temp.current.setMap(null); temp.current = null }
    if (pending) temp.current = new maps.Marker({ map: m, position: pending, title: 'New place', icon: dotIcon(maps, '#f59e0b', '?') })
    if (!fitted.current && n > 1) { m.fitBounds(b, 50); fitted.current = true }
  })

  const add = () => {
    const s = newStop.trim()
    if (!s) return
    if (stops.some(x => same(x, s))) { setMsg(`"${s}" is already in the list.`); return }
    setStops([...stops, s]); setNewStop(''); setActive(s); setMsg(`Now click the place of "${s}" on the map.`)
  }
  const addPendingAsNew = () => {
    const s = pendingName.trim()
    if (!s) return
    if (stops.some(x => same(x, s))) { place(stops.find(x => same(x, s)), pending); return }
    setValues(v => ({ ...v, stops: [...(Array.isArray(v.stops) ? v.stops : []), s] }))
    live.current = { ...live.current, stops: [...stops, s] }
    place(s, pending)
  }
  const move = (i, d) => { const l = stops.slice(); const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; setStops(l) }
  const remove = s => { setStops(stops.filter(x => x !== s)); if (same(active, s)) setActive('') }
  const goFind = async () => {
    const p = await findPlace(find)
    if (!p) { setMsg(`Could not find "${find}". Try an area or town name.`); return }
    map.current?.setCenter(p); map.current?.setZoom(15); setMsg('Now click the exact place on the map.')
  }
  const unpinned = stops.filter(s => !points.some(p => same(p.name, s)))

  return <div className="field-label stop-pins">
    <span>Stops in pick-up order & their map places (for live bus tracking)</span>
    <div className="stop-pins-grid">
      <div className="stop-pins-list">
        <div style={{ display: 'flex', gap: 6 }}>
          <input className="plain-input" placeholder="Add a stop, e.g. Thudiyalur bus stand" value={newStop} onChange={e => setNewStop(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
          <button type="button" className="secondary-button" onClick={add}>Add</button>
        </div>
        <ol>
          {stops.map((s, i) => {
            const has = points.some(p => same(p.name, s))
            return <li key={s} className={same(active, s) ? 'on' : ''}>
              <button type="button" className="pick" onClick={() => { setActive(same(active, s) ? '' : s); setPending(null) }} title="Choose, then click on the map">
                <b>{i + 1}</b> {s} <small className={has ? 'ok' : 'no'}>{same(active, s) ? 'Click its place on the map' : has ? 'Pinned (drag the pin to adjust)' : 'No place yet'}</small>
              </button>
              <span className="tools">
                <button type="button" onClick={() => move(i, -1)} disabled={!i} aria-label="Move up">↑</button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === stops.length - 1} aria-label="Move down">↓</button>
                <button type="button" onClick={() => remove(s)} aria-label={`Remove ${s}`}>✕</button>
              </span>
            </li>
          })}
          <li className={active === SCHOOL ? 'on' : ''}>
            <button type="button" className="pick" onClick={() => { setActive(active === SCHOOL ? '' : SCHOOL); setPending(null) }}><b>🏫</b> School gate <small className={gate ? 'ok' : 'no'}>{active === SCHOOL ? 'Click the gate on the map' : gate ? 'Pinned (drag to adjust)' : 'No place yet'}</small></button>
          </li>
        </ol>
        {!stops.length && <p className="muted-line">Add the stops in the order the bus picks children up in the morning, or just click a place on the map. The evening trip uses the same stops in reverse.</p>}
      </div>
      <div className="stop-pins-map">
        {!mapErr && ready && <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
          <input className="plain-input" placeholder="Find an area, e.g. Thudiyalur, Coimbatore" value={find} onChange={e => setFind(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); goFind() } }} />
          <button type="button" className="secondary-button" onClick={goFind}>Find</button>
        </div>}
        {mapErr ? <div className="live-bus-nomap"><strong>Map not available</strong><p>{mapErr}</p><p>Stops are still saved; the driver can save each stop's place from the app.</p></div> : <div ref={div} className="stop-pins-canvas" data-testid="stop-map" />}
        {pending && <div className="stop-pending" data-testid="stop-pending">
          <strong>Which stop is this place?</strong>
          <div className="chips">
            {unpinned.map(s => <button type="button" key={s} className="secondary-button" onClick={() => place(s, pending)}>{s}</button>)}
            <button type="button" className="secondary-button" onClick={() => place(SCHOOL, pending)}>🏫 School gate</button>
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
            <input className="plain-input" placeholder="Or type a new stop name" value={pendingName} autoFocus onChange={e => setPendingName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addPendingAsNew() } }} />
            <button type="button" className="primary-button" onClick={addPendingAsNew} disabled={!pendingName.trim()}>Add stop here</button>
            <button type="button" className="secondary-button" onClick={() => setPending(null)}>Cancel</button>
          </div>
        </div>}
        <p className="muted-line" style={{ margin: '6px 0 0' }}>{msg || (active ? `Click on the map to set the place of "${active === SCHOOL ? 'School gate' : active}".` : 'Click anywhere on the map to pin a stop or the school gate. Drag a pin to adjust it.')}</p>
      </div>
    </div>
  </div>
}
