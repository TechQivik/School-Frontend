// Transport route form: the stops in pick-up order, and a Google map to pin each stop's place.
// Pick a stop in the list, then click on the map (or drag its pin). The driver can also save a stop
// on the spot from the app ("Save stop here"); both write the same stopPoints.
import { useEffect, useRef, useState } from 'react'
import { api } from '../../api/client'
import { mapConfig, loadGoogleMaps, dotIcon, schoolIcon } from '../../lib/googleMaps'

const SCHOOL = '__SCHOOL__'
const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase()

export default function StopPinsPanel({ values, setValues }) {
  const stops = Array.isArray(values.stops) ? values.stops : []
  const points = Array.isArray(values.stopPoints) ? values.stopPoints : []
  const [newStop, setNewStop] = useState(''), [active, setActive] = useState(''), [mapErr, setMapErr] = useState(''), [school, setSchool] = useState(null), [msg, setMsg] = useState('')
  const div = useRef(null), map = useRef(null), gm = useRef(null), pins = useRef([]), activeRef = useRef(''), fitted = useRef(false)
  activeRef.current = active
  const listRef = useRef({ stops, points }); listRef.current = { stops, points }
  const valuesId = useRef(values._id); valuesId.current = values._id

  const setStops = list => setValues(v => ({ ...v, stops: list, stopPoints: (Array.isArray(v.stopPoints) ? v.stopPoints : []).filter(p => list.some(s => same(s, p.name))) }))
  const setPoint = (name, lat, lng) => {
    const p = { name, lat: +lat.toFixed(6), lng: +lng.toFixed(6) }
    setValues(v => ({ ...v, stopPoints: [...(Array.isArray(v.stopPoints) ? v.stopPoints : []).filter(x => !same(x.name, name)), p] }))
  }
  const saveSchool = async (lat, lng) => {
    const loc = { lat: +lat.toFixed(6), lng: +lng.toFixed(6) }
    setSchool(loc)
    if (!valuesId.current) { setMsg('Save the route first, then pin the school gate.'); return }
    try { await api(`/school/transport/routes/${valuesId.current}/stop-location`, { method: 'POST', body: { name: SCHOOL, ...loc } }); setMsg('School gate place saved.') } catch (e) { setMsg(e.message) }
  }
  const pinHere = (lat, lng) => {
    const name = activeRef.current
    if (!name) { setMsg('First choose a stop (or the school gate) in the list, then click its place on the map.'); return }
    if (name === SCHOOL) saveSchool(lat, lng); else { setPoint(name, lat, lng); setMsg(`${name}: place set. Click "Save" to keep it.`) }
    // move on to the next stop that has no place yet
    const { stops: st, points: pt } = listRef.current
    const next = st.find(s => !same(s, name) && !pt.some(p => same(p.name, s)))
    if (name !== SCHOOL) setActive(next || '')
  }

  useEffect(() => {
    let live = true
    mapConfig().then(c => { if (live) setSchool(c.schoolLocation || null); return loadGoogleMaps(c.googleMapsKey) }).then(maps => {
      if (!live || !div.current) return
      gm.current = maps
      map.current = new maps.Map(div.current, { center: { lat: 13.0827, lng: 80.2707 }, zoom: 12, mapTypeControl: false, streetViewControl: false, clickableIcons: false, draggableCursor: 'crosshair' })
      map.current.addListener('click', e => pinHere(e.latLng.lat(), e.latLng.lng()))
      setMapErr(''); setValues(v => ({ ...v }))
    }).catch(e => live && setMapErr(e.message))
    return () => { live = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // redraw pins
  useEffect(() => {
    const maps = gm.current, m = map.current
    if (!maps || !m) return
    pins.current.forEach(p => p.setMap(null)); pins.current = []
    const b = new maps.LatLngBounds(); let n = 0
    points.forEach(p => {
      const i = stops.findIndex(s => same(s, p.name))
      if (i < 0) return
      const mk = new maps.Marker({ map: m, position: { lat: p.lat, lng: p.lng }, title: p.name, draggable: true, icon: dotIcon(maps, same(active, p.name) ? '#dc2626' : '#16a34a', String(i + 1)) })
      mk.addListener('dragend', e => setPoint(p.name, e.latLng.lat(), e.latLng.lng()))
      mk.addListener('click', () => setActive(p.name))
      pins.current.push(mk); b.extend({ lat: p.lat, lng: p.lng }); n++
    })
    if (school) { pins.current.push(new maps.Marker({ map: m, position: school, title: 'School gate', icon: schoolIcon(maps) })); b.extend(school); n++ }
    if (!fitted.current && n) { if (n > 1) m.fitBounds(b, 50); else { m.setCenter(b.getCenter()); m.setZoom(15) } fitted.current = true }
  }) // every render: cheap, keeps pins in step with the list

  const add = () => {
    const s = newStop.trim()
    if (!s) return
    if (stops.some(x => same(x, s))) { setMsg(`"${s}" is already in the list.`); return }
    setStops([...stops, s]); setNewStop(''); setActive(s); setMsg(`Now click the place of "${s}" on the map.`)
  }
  const move = (i, d) => { const l = stops.slice(); const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; setStops(l) }
  const remove = s => { setStops(stops.filter(x => x !== s)); if (same(active, s)) setActive('') }

  return <div className="field-label stop-pins">
    <span>Stops in pick-up order & their map places (for live bus tracking)</span>
    <div className="stop-pins-grid">
      <div className="stop-pins-list">
        <div style={{ display: 'flex', gap: 6 }}>
          <input className="plain-input" placeholder="Add a stop, e.g. Adyar signal" value={newStop} onChange={e => setNewStop(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
          <button type="button" className="secondary-button" onClick={add}>Add</button>
        </div>
        <ol>
          {stops.map((s, i) => {
            const has = points.some(p => same(p.name, s))
            return <li key={s} className={same(active, s) ? 'on' : ''}>
              <button type="button" className="pick" onClick={() => setActive(s)} title="Choose, then click on the map">
                <b>{i + 1}</b> {s} <small className={has ? 'ok' : 'no'}>{has ? 'Pinned' : 'No place yet'}</small>
              </button>
              <span className="tools">
                <button type="button" onClick={() => move(i, -1)} disabled={!i} aria-label="Move up">↑</button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === stops.length - 1} aria-label="Move down">↓</button>
                <button type="button" onClick={() => remove(s)} aria-label={`Remove ${s}`}>✕</button>
              </span>
            </li>
          })}
          <li className={active === SCHOOL ? 'on' : ''}>
            <button type="button" className="pick" onClick={() => setActive(SCHOOL)}><b>🏫</b> School gate <small className={school ? 'ok' : 'no'}>{school ? 'Pinned' : 'No place yet'}</small></button>
          </li>
        </ol>
        {!stops.length && <p className="muted-line">Add the stops in the order the bus picks children up in the morning. The evening trip uses the same stops in reverse.</p>}
      </div>
      <div className="stop-pins-map">
        {mapErr ? <div className="live-bus-nomap"><strong>Map not available</strong><p>{mapErr}</p><p>Stops are still saved; the driver can save each stop's place from the app.</p></div> : <div ref={div} className="stop-pins-canvas" data-testid="stop-map" />}
        <p className="muted-line" style={{ margin: '6px 0 0' }}>{msg || (active ? `Click on the map to set the place of "${active === SCHOOL ? 'School gate' : active}". Drag a pin to adjust it.` : 'Choose a stop in the list, then click its place on the map.')}</p>
      </div>
    </div>
  </div>
}
