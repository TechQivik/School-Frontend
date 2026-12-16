import { useEffect, useState } from 'react'
import { Plus, X } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, OkBox } from '../../../components/common/ui'
import { api } from '../../../api/client'

const blank = { key: '', name: '' }

export default function ModuleMasterPage() {
  const [modules, setModules] = useState([])
  const [form, setForm] = useState(blank)
  const [editing, setEditing] = useState(null)
  const [screenModule, setScreenModule] = useState(null)
  const [screens, setScreens] = useState([])
  const [screenName, setScreenName] = useState('')
  const [screenKey, setScreenKey] = useState('')
  const [screenKeyEdited, setScreenKeyEdited] = useState(false)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')

  const load = async () => {
    try {
      const response = await api('/modules')
      setModules(response.data.items)
    } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [])

  const open = module => {
    setEditing(module?._id || null)
    setForm(module ? { key: module.key, name: module.name } : blank)
    setErr('')
    setShow(true)
  }

  const save = async event => {
    event.preventDefault()
    setBusy(true)
    setErr('')
    setOk('')
    try {
      await api(editing ? `/modules/${editing}` : '/modules', {
        method: editing ? 'PATCH' : 'POST',
        body: editing ? { name: form.name } : { key: form.key, name: form.name },
      })
      setShow(false)
      setOk(editing ? 'Module updated.' : 'Module created.')
      await load()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  const toggleActive = async module => {
    setErr('')
    setOk('')
    try {
      await api(`/modules/${module._id}`, { method: 'PATCH', body: { isActive: !module.isActive } })
      setOk(`${module.name} ${module.isActive ? 'deactivated' : 'activated'}.`)
      await load()
    } catch (e) { setErr(e.message) }
  }

  const remove = async module => {
    if (!confirm(`Delete ${module.name}? Its saved plan, subscription and role assignments will also be removed.`)) return
    setErr('')
    setOk('')
    try {
      await api(`/modules/${module._id}`, { method: 'DELETE' })
      setOk('Module deleted.')
      await load()
    } catch (e) { setErr(e.message) }
  }

  const openScreens = module => {
    setScreenModule(module)
    setScreens((module.screens || []).map(screen => ({ ...screen })))
    setScreenName('')
    setScreenKey('')
    setScreenKeyEdited(false)
    setErr('')
  }
  const addScreen = event => {
    event.preventDefault()
    const key = screenKey.trim().toUpperCase()
    const name = screenName.trim()
    if (!/^[A-Z][A-Z0-9_]*$/.test(key) || !name) {
      setErr('Enter a screen name and a key starting with a letter (letters, numbers and underscores only).')
      return
    }
    if (screens.some(screen => screen.key === key)) {
      setErr('That screen key already exists in this module.')
      return
    }
    setScreens([...screens, { key, name, isActive: true }])
    setScreenName('')
    setScreenKey('')
    setScreenKeyEdited(false)
    setErr('')
  }
  const saveScreens = async () => {
    setBusy(true)
    setErr('')
    setOk('')
    try {
      const response = await api(`/modules/${screenModule._id}/screens`, { method: 'PUT', body: { screens } })
      setModules(items => items.map(item => item._id === screenModule._id ? response.data.module : item))
      setScreenModule(null)
      setOk(`Screens updated for ${screenModule.name}.`)
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  return <>
    <PageHeader title="Module master" description="Create modules, then manage their screens. Add active modules to a plan and school subscription before configuring their User Roles access." action={<button className="primary-button" onClick={() => open()}><Plus size={17} /> Add module</button>} />
    <OkBox msg={ok} /><ErrorBox msg={err} />
    <section className="panel listing-panel">
      {!modules.length ? <div className="empty-state">No modules found.</div> :
        <div className="table-scroll"><table className="data-table">
          <thead><tr><th>Module</th><th>Key</th><th>Screens</th><th>Status</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
          <tbody>{modules.map(module => <tr key={module._id}>
            <td><strong>{module.name}</strong></td>
            <td><code>{module.key}</code></td>
            <td>{(module.screens || []).filter(screen => screen.isActive).length}</td>
            <td><span className={`status-pill ${module.isActive ? 'active' : 'inactive'}`}>{module.isActive ? 'Active' : 'Inactive'}</span></td>
            <td><div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
              <button className="secondary-button" onClick={() => open(module)}>Edit</button>
              <button className="secondary-button" onClick={() => openScreens(module)}>Manage screens</button>
              <button className="secondary-button" onClick={() => toggleActive(module)}>{module.isActive ? 'Deactivate' : 'Activate'}</button>
              <button className="secondary-button" style={{ color: '#c53030', borderColor: '#f3c4c4' }} onClick={() => remove(module)}>Delete</button>
            </div></td>
          </tr>)}</tbody>
        </table></div>}
    </section>

    {show && <div className="modal-backdrop" onClick={() => !busy && setShow(false)}>
      <div className="modal-card" onClick={event => event.stopPropagation()}>
        <div className="modal-heading"><h2>{editing ? 'Edit module' : 'Create module'}</h2><button className="icon-button" disabled={busy} onClick={() => setShow(false)}><X size={19} /></button></div>
        <form onSubmit={save}>
          <label className="field-label">Module name<input className="plain-input" required maxLength={80} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
          <label className="field-label">Module key<input className="plain-input" required disabled={!!editing} pattern="[A-Za-z][A-Za-z0-9_]*" title="Start with a letter; use only letters, numbers and underscores." value={form.key} onChange={event => setForm({ ...form, key: event.target.value.toUpperCase() })} /><small>{editing ? 'Module keys are fixed after creation.' : 'Use a unique code, for example LIBRARY or STUDENT_PORTFOLIO.'}</small></label>
          <ErrorBox msg={err} />
          <div className="modal-actions"><button type="button" className="secondary-button" disabled={busy} onClick={() => setShow(false)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save module'}</button></div>
        </form>
      </div>
    </div>}
    {screenModule && <div className="modal-backdrop" onClick={() => !busy && setScreenModule(null)}>
      <div className="modal-card" style={{ maxHeight: '92vh', overflowY: 'auto' }} onClick={event => event.stopPropagation()}>
        <div className="modal-heading"><div><h2>Manage screens</h2><p>{screenModule.name} ({screenModule.key})</p></div><button className="icon-button" disabled={busy} onClick={() => setScreenModule(null)}><X size={19} /></button></div>
        <p style={{ color: 'var(--muted)', fontSize: 13 }}>Screens are menu entries associated with this module. Active screens appear under the module in the school navigation and role-access list. Each new screen also needs its feature page implemented in the application.</p>
        <form onSubmit={addScreen} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', alignItems: 'end', gap: 10 }}>
          <label className="field-label">Screen name<input className="plain-input" required maxLength={80} value={screenName} onChange={event => { const name = event.target.value; setScreenName(name); if (!screenKeyEdited) setScreenKey(name.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '')) }} /></label>
          <label className="field-label">Screen key<input className="plain-input" required pattern="[A-Za-z][A-Za-z0-9_]*" value={screenKey} onChange={event => { setScreenKeyEdited(true); setScreenKey(event.target.value.toUpperCase()) }} /></label>
          <button className="secondary-button" style={{ marginBottom: 14 }}>Add</button>
        </form>
        {screens.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Screen</th><th>Key</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {screens.map((screen, index) => <tr key={screen.key}><td><input aria-label="Screen name" className="plain-input" value={screen.name} maxLength={80} onChange={event => setScreens(items => items.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} /></td>
            <td><code>{screen.key}</code></td><td>{screen.isActive ? 'Active' : 'Inactive'}</td>
            <td><div style={{ display: 'flex', gap: 6 }}><button type="button" className="secondary-button" onClick={() => setScreens(items => items.map((item, i) => i === index ? { ...item, isActive: !item.isActive } : item))}>{screen.isActive ? 'Deactivate' : 'Activate'}</button><button type="button" className="secondary-button" style={{ color: '#c53030' }} onClick={() => setScreens(items => items.filter((_, i) => i !== index))}>Remove</button></div></td>
          </tr>)}
        </tbody></table></div> : <div className="empty-state">No screens added yet.</div>}
        <ErrorBox msg={err} />
        <div className="modal-actions"><button type="button" className="secondary-button" disabled={busy} onClick={() => setScreenModule(null)}>Cancel</button><button className="primary-button" disabled={busy} onClick={saveScreens}>{busy ? 'Saving…' : 'Save screens'}</button></div>
      </div>
    </div>}
  </>
}
