import { useEffect, useState } from 'react'
import { ErrorBox, OkBox } from '../../components/common/ui'
import { api } from '../../api/client'

const TYPES = [['LEAVE', 'Leave'], ['OD', 'On duty (OD)'], ['PERMISSION', 'Permission']]

export default function LeaveDuplicateSettings() {
  const [blockedTypes, setBlockedTypes] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')

  useEffect(() => {
    let active = true
    api('/school/leave-settings')
      .then(response => active && setBlockedTypes(response.data.duplicateBlockTypes || []))
      .catch(reason => active && setError(reason.message))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  const toggle = type => setBlockedTypes(current => current.includes(type)
    ? current.filter(value => value !== type)
    : [...current, type])
  const save = async () => {
    setBusy(true)
    setError('')
    setSaved('')
    try {
      const response = await api('/school/leave-settings', { method: 'PUT', body: { duplicateBlockTypes: blockedTypes } })
      setBlockedTypes(response.data.duplicateBlockTypes)
      setSaved('Duplicate request rules saved.')
    } catch (reason) {
      setError(reason.message)
    } finally {
      setBusy(false)
    }
  }

  return <section className="panel" style={{ marginBottom: 16 }}>
    <div className="panel-heading">
      <div><h3>Same-type duplicate requests</h3><p>Choose whether overlapping requests of each type are blocked. OD and Permission are also blocked when a Leave already covers that date.</p></div>
      <button type="button" className="secondary-button" disabled={loading || busy} onClick={save}>{busy ? 'Saving…' : 'Save rules'}</button>
    </div>
    <ErrorBox msg={error} /><OkBox msg={saved} />
    <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
      {TYPES.map(([value, name]) => <label key={value} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
        <input type="checkbox" checked={blockedTypes.includes(value)} disabled={loading || busy} onChange={() => toggle(value)} />
        Block duplicate {name.toLowerCase()} requests
      </label>)}
    </div>
  </section>
}
