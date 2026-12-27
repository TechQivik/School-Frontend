import { useEffect, useState } from 'react'
import { BellRing } from 'lucide-react'
import { api } from '../../api/client'

const ROLE = { PARENT: 'Parents', STUDENT: 'Students', TEACHER: 'Teachers', SCHOOL_ADMIN: 'Admins', DRIVER: 'Bus drivers' }
/** Sheet 27 Dec (mobile #13): is phone notification set up, and how many people get pushes on their phone. */
export default function PushStatus() {
  const [d, setD] = useState(null)
  useEffect(() => { api('/school/devices/status').then(r => setD(r.data)).catch(() => setD(null)) }, [])
  if (!d || typeof d.configured !== 'boolean') return null   // older server: show nothing
  const rows = (Array.isArray(d.roles) ? d.roles : []).filter(r => r.logins || r.withPhone)
  return <section className={`panel push-status ${d.configured ? 'ok' : 'off'}`} data-testid="push-status">
    <div className="push-status-head"><BellRing size={18} /><b>Phone notifications: {d.configured ? 'switched on' : 'not set up on the server'}</b></div>
    {!d.configured && <p>Parents still see every notice in the app's notification list, but no pop-up arrives on the phone. Add the Firebase keys (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY) in the server settings and restart it.</p>}
    {d.configured && <p>A pop-up reaches only people who installed the latest app, signed in and allowed notifications. Anyone can check their phone in the app: Profile → Send test notification.</p>}
    {!!rows.length && <div className="push-status-roles">{rows.map(r => <span key={r.role}><b>{r.withPhone}</b> of {r.logins} {ROLE[r.role] || r.role} with a phone</span>)}</div>}
  </section>
}
