// Public privacy notice of a school: /privacy/<SCHOOL CODE>
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../../api/client'

export default function PrivacyPage() {
  const { code } = useParams()
  const [d, setD] = useState(null), [err, setErr] = useState('')
  useEffect(() => { api(`/public/privacy/${code}`).then(r => setD(r.data)).catch(e => setErr(e.message)) }, [code])
  return <div className="pub-wrap"><div className="pub-card">
    <h2>Privacy notice</h2>
    {err ? <p className="form-error">{err}</p> : !d ? <p className="muted-line">Loading…</p> : <><pre className="fs-policy" style={{ maxHeight: 'none' }}>{d.text}</pre><p className="muted-line">Version {d.version}</p></>}
  </div></div>
}
