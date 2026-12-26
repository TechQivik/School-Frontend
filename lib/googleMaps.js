// Google Maps for live bus tracking. The key is never in the code: the server gives it
// from the Hostinger env var GOOGLE_MAPS_KEY (GET /school/transport/map-config).
import { api } from '../api/client'

let configPromise = null
let mapsPromise = null

export function mapConfig() {
  if (!configPromise) configPromise = api('/school/transport/map-config').then(r => r.data || {}).catch(e => { configPromise = null; throw e })
  return configPromise
}

/** Loads the Maps JavaScript API once. Resolves to window.google.maps. */
export function loadGoogleMaps(key) {
  if (window.google?.maps?.Map) return Promise.resolve(window.google.maps)
  if (!key) return Promise.reject(new Error('Google Maps key is not set. Add GOOGLE_MAPS_KEY in Hostinger → Environment variables and redeploy the backend.'))
  if (mapsPromise) return mapsPromise
  mapsPromise = new Promise((resolve, reject) => {
    window.__tqMapsReady = () => resolve(window.google.maps)
    window.gm_authFailure = () => reject(new Error('Google Maps rejected the key. Check that "Maps JavaScript API" is enabled and this website address is allowed for the key.'))
    const s = document.createElement('script')
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=__tqMapsReady`
    s.async = true
    s.onerror = () => { mapsPromise = null; reject(new Error('Could not load Google Maps. Check the internet connection.')) }
    document.head.appendChild(s)
  })
  return mapsPromise
}

const svg = s => ({ url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(s) })

/** Bus marker, turned to its heading. */
export function busIcon(maps, heading = 0, color = '#1d4ed8') {
  return { ...svg(`<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44"><g transform="rotate(${Math.round(heading || 0)} 22 22)"><path d="M22 2 L27 9 L17 9 Z" fill="${color}"/></g><circle cx="22" cy="22" r="14" fill="${color}" stroke="#fff" stroke-width="3"/><rect x="15" y="15" width="14" height="12" rx="2.5" fill="#fff"/><rect x="17" y="17" width="10" height="4" fill="${color}"/><circle cx="18" cy="29" r="1.8" fill="#fff"/><circle cx="26" cy="29" r="1.8" fill="#fff"/></svg>`), scaledSize: new maps.Size(44, 44), anchor: new maps.Point(22, 22) }
}

export function dotIcon(maps, color = '#16a34a', label = '') {
  return { ...svg(`<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 26 26"><circle cx="13" cy="13" r="10" fill="${color}" stroke="#fff" stroke-width="3"/><text x="13" y="17" font-size="11" font-family="Arial" font-weight="700" fill="#fff" text-anchor="middle">${label}</text></svg>`), scaledSize: new maps.Size(26, 26), anchor: new maps.Point(13, 13) }
}

export function schoolIcon(maps) {
  return { ...svg('<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 34 34"><circle cx="17" cy="17" r="15" fill="#7c3aed" stroke="#fff" stroke-width="3"/><path d="M9 15 L17 10 L25 15 L17 20 Z M12 17 V22 Q17 25 22 22 V17" fill="#fff"/></svg>'), scaledSize: new maps.Size(34, 34), anchor: new maps.Point(17, 17) }
}

/** Moves a marker smoothly to its new place (so the bus glides instead of jumping). */
export function glide(marker, to, ms = 1500) {
  const from = marker.getPosition?.()
  if (!from) return marker.setPosition(to)
  const a = { lat: from.lat(), lng: from.lng() }, t0 = performance.now()
  const step = now => {
    const k = Math.min(1, (now - t0) / ms)
    marker.setPosition({ lat: a.lat + (to.lat - a.lat) * k, lng: a.lng + (to.lng - a.lng) * k })
    if (k < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

export const STATUS_TEXT = {
  NOT_STARTED: 'Not started', DELAYED: 'Late – trip not started', DRIVER_TO_SCHOOL: 'Driver travelling to school', AT_SCHOOL: 'At school – collecting the vehicle', STARTING: 'Starting', ON_THE_WAY: 'On the way', NO_SIGNAL: 'No signal from the bus',
  REACHED_SCHOOL: 'Reached school', ENDED: 'Trip ended',
}
export const STATUS_COLOR = { NOT_STARTED: '#94a3b8', DELAYED: '#dc2626', DRIVER_TO_SCHOOL: '#0ea5e9', AT_SCHOOL: '#6366f1', STARTING: '#0ea5e9', ON_THE_WAY: '#16a34a', NO_SIGNAL: '#f59e0b', REACHED_SCHOOL: '#7c3aed', ENDED: '#64748b' }

// Finds a place by name/address with OpenStreetMap (free, no key). Used only to centre the map
// near the school before its gate is pinned, and for the "Find area" box.
const geoCache = {}
export async function findPlace(q) {
  q = String(q || '').trim()
  if (!q) return null
  if (q in geoCache) return geoCache[q]
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } })
    const j = await r.json()
    geoCache[q] = j?.[0] ? { lat: +j[0].lat, lng: +j[0].lon } : null
  } catch { geoCache[q] = null }
  return geoCache[q]
}

/** Where to open the map: the school gate, else the school's address/city, else this device's location. */
export async function startPlace(cfg = {}) {
  if (cfg.schoolLocation) return { ...cfg.schoolLocation, zoom: 15 }
  for (const q of [cfg.schoolAddress, cfg.schoolName && cfg.schoolCity ? `${cfg.schoolName}, ${cfg.schoolCity}` : '', cfg.schoolCity]) {
    const p = await findPlace(q)
    if (p) return { ...p, zoom: q === cfg.schoolCity ? 12 : 15 }
  }
  const here = await new Promise(res => {
    if (!navigator.geolocation) return res(null)
    navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res(null), { timeout: 6000, maximumAge: 600000 })
  })
  return here ? { ...here, zoom: 14 } : { lat: 22.5, lng: 79, zoom: 5 }   // India
}

/** Map / Satellite switch on every map (satellite shows roads and names on top: "hybrid"). */
export function mapTypeOpts(maps) {
  return { mapTypeControl: true, mapTypeId: 'roadmap',
    mapTypeControlOptions: { mapTypeIds: ['roadmap', 'hybrid'], style: maps?.MapTypeControlStyle?.HORIZONTAL_BAR, position: maps?.ControlPosition?.TOP_LEFT } }
}

export const STUDENT_STATUS = { WAITING: 'Waiting for pickup', NOTIFIED: 'Parent notified', ACKNOWLEDGED: 'Parent acknowledged', ARRIVED: 'Bus arrived', PICKED_UP: 'Picked up', DROPPED: 'Dropped', MISSED: 'Pickup missed' }
export const ACK_STATUS = { NONE: '—', PENDING: 'Pending', ACKNOWLEDGED: 'Acknowledged', PICKUP_COMPLETED: 'Pickup completed', EXPIRED: 'Notification expired' }
export const EVENT_TEXT = {
  TRIP_STARTED: 'Trip started', DRIVER_REACHED_SCHOOL: 'Driver reached school', VEHICLE_COLLECTED: 'Vehicle collected', VEHICLE_DEPARTED: 'Vehicle departed from school',
  PICKUP_ROUTE_STARTED: 'Pickup route started', DROP_ROUTE_STARTED: 'Drop route started', ARRIVAL_NOTIFICATION_SENT: 'Arrival notification sent', REMINDER_NOTIFICATION_SENT: 'Reminder sent',
  PARENT_ACKNOWLEDGED: 'Parent acknowledged', BUS_ARRIVED: 'Bus arrived', STUDENT_PICKED_UP: 'Student picked up', STUDENT_DROPPED: 'Student dropped', PICKUP_MISSED: 'Pickup missed',
  PICKUP_COMPLETED: 'Pickup completed', REACHED_SCHOOL: 'Reached school', DROP_COMPLETED: 'Drop completed', TRIP_COMPLETED: 'Trip completed', STUDENT_STATUS_UNDONE: 'Pickup mark undone',
}
