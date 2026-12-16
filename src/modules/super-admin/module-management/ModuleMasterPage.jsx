import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, OkBox } from '../../../components/common/ui'
import { api } from '../../../api/client'

const blank = { key: '', name: '' }
const fieldTypes = [
  ['text', 'Text'], ['number', 'Number'], ['date', 'Date'], ['textarea', 'Textarea'],
  ['select', 'Select'], ['checkbox', 'Checkbox'], ['radio', 'Radio'],
]
const newField = () => ({ key: '', label: '', type: 'text', required: false, placeholder: '', options: [], min: '', max: '', rows: 4 })
const fieldKeyFromLabel = label => label.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '')
const normalizedScreenName = name => {
  const normalized = name.trim().toLocaleLowerCase().replace(/[^a-z0-9]/g, '')
  return normalized.endsWith('ies') ? `${normalized.slice(0, -3)}y`
    : normalized.endsWith('s') && !normalized.endsWith('ss') ? normalized.slice(0, -1) : normalized
}
const moveItem = (items, index, direction) => {
  const nextIndex = index + direction
  if (nextIndex < 0 || nextIndex >= items.length) return items
  const next = [...items]
  ;[next[index], next[nextIndex]] = [next[nextIndex], next[index]]
  return next
}

export default function ModuleMasterPage() {
  const [modules, setModules] = useState([])
  const [form, setForm] = useState(blank)
  const [editing, setEditing] = useState(null)
  const [screenModule, setScreenModule] = useState(null)
  const [screens, setScreens] = useState([])
  const [screenName, setScreenName] = useState('')
  const [screenKey, setScreenKey] = useState('')
  const [screenKeyEdited, setScreenKeyEdited] = useState(false)
  const [selectedScreenKey, setSelectedScreenKey] = useState('')
  const [fieldDraft, setFieldDraft] = useState(newField())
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
    setSelectedScreenKey(module.screens?.[0]?.key || '')
    setScreenName('')
    setScreenKey('')
    setScreenKeyEdited(false)
    setFieldDraft(newField())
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
    if (screens.some(screen => screen.key === key || normalizedScreenName(screen.name) === normalizedScreenName(name))) {
      setErr('A screen with that key or name already exists in this module.')
      return
    }
    setScreens([...screens, { key, name, isActive: true, fields: [] }])
    setSelectedScreenKey(key)
    setScreenName('')
    setScreenKey('')
    setScreenKeyEdited(false)
    setErr('')
  }
  const selectedScreen = screens.find(screen => screen.key === selectedScreenKey)
  const updateScreen = (key, update) => setScreens(items => items.map(screen => screen.key === key ? { ...screen, ...update } : screen))
  const addField = event => {
    event.preventDefault()
    const key = fieldDraft.key.trim().toUpperCase()
    const label = fieldDraft.label.trim()
    if (!/^[A-Z][A-Z0-9_]{0,49}$/.test(key) || !label) {
      setErr('Enter a field name starting with a letter, and a field label.')
      return
    }
    if (selectedScreen.fields?.some(field => field.key === key)) {
      setErr('That field name already exists in this screen.')
      return
    }
    if (['select', 'radio'].includes(fieldDraft.type) && !fieldDraft.options.length) {
      setErr('Add at least one option for Select and Radio fields.')
      return
    }
    updateScreen(selectedScreen.key, { fields: [...(selectedScreen.fields || []), { ...fieldDraft, key, label }] })
    setFieldDraft(newField())
    setErr('')
  }
  const updateField = (fieldIndex, update) => updateScreen(selectedScreen.key, {
    fields: selectedScreen.fields.map((field, index) => index === fieldIndex ? { ...field, ...update } : field),
  })
  const addOption = () => setFieldDraft(value => ({ ...value, options: [...value.options, { label: '', value: '' }] }))
  const updateOption = (index, update) => setFieldDraft(value => ({
    ...value, options: value.options.map((option, optionIndex) => optionIndex === index ? { ...option, ...update } : option),
  }))
  const removeOption = index => setFieldDraft(value => ({ ...value, options: value.options.filter((_, optionIndex) => optionIndex !== index) }))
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
        <p style={{ color: 'var(--muted)', fontSize: 13 }}>Create screens for this module and configure their fields. Active screens appear in school navigation; configured fields are rendered as an entry form when the screen is opened.</p>
        <form onSubmit={addScreen} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', alignItems: 'end', gap: 10 }}>
          <label className="field-label">Screen name<input className="plain-input" required maxLength={80} value={screenName} onChange={event => { const name = event.target.value; setScreenName(name); if (!screenKeyEdited) setScreenKey(name.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '')) }} /></label>
          <label className="field-label">Screen key<input className="plain-input" required pattern="[A-Za-z][A-Za-z0-9_]*" value={screenKey} onChange={event => { setScreenKeyEdited(true); setScreenKey(event.target.value.toUpperCase()) }} /></label>
          <button className="secondary-button" style={{ marginBottom: 14 }}>Add</button>
        </form>
        {screens.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Screen</th><th>Key</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {screens.map((screen, index) => <tr key={`${screen.key}-${index}`}><td><input aria-label="Screen name" className="plain-input" value={screen.name} maxLength={80} onChange={event => updateScreen(screen.key, { name: event.target.value })} /></td>
            <td><code>{screen.key}</code></td><td>{screen.isActive ? 'Active' : 'Inactive'}</td>
            <td><div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="secondary-button" onClick={() => setSelectedScreenKey(screen.key)}>{selectedScreenKey === screen.key ? 'Editing fields' : `Fields (${screen.fields?.length || 0})`}</button>
              <button type="button" className="secondary-button" onClick={() => updateScreen(screen.key, { isActive: !screen.isActive })}>{screen.isActive ? 'Deactivate' : 'Activate'}</button>
              <button type="button" className="secondary-button" disabled={index === 0} aria-label="Move screen up" onClick={() => setScreens(items => moveItem(items, index, -1))}><ArrowUp size={15} /></button>
              <button type="button" className="secondary-button" disabled={index === screens.length - 1} aria-label="Move screen down" onClick={() => setScreens(items => moveItem(items, index, 1))}><ArrowDown size={15} /></button>
              <button type="button" className="secondary-button" style={{ color: '#c53030' }} onClick={() => { setScreens(items => items.filter((_, i) => i !== index)); if (selectedScreenKey === screen.key) setSelectedScreenKey(screens[index + 1]?.key || screens[index - 1]?.key || '') }}>Remove</button>
            </div></td>
          </tr>)}
        </tbody></table></div> : <div className="empty-state">No screens added yet.</div>}
        {selectedScreen && <>
          <div style={{ marginTop: 22, borderTop: '1px solid var(--border)', paddingTop: 18 }}>
            <h3 style={{ margin: '0 0 12px' }}>Fields for {selectedScreen.name}</h3>
            {selectedScreen.fields?.length ? <div style={{ display: 'grid', gap: 10, marginBottom: 18 }}>
              {selectedScreen.fields.map((field, index) => <div key={`${field.key}-${index}`} className="panel" style={{ padding: 14, margin: 0 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 150px auto', gap: 10, alignItems: 'end' }}>
                  <label className="field-label">Field name<input className="plain-input" maxLength={50} pattern="[A-Za-z][A-Za-z0-9_]*" value={field.key} onChange={event => updateField(index, { key: event.target.value.toUpperCase() })} /></label>
                  <label className="field-label">Field label<input className="plain-input" maxLength={80} value={field.label} onChange={event => updateField(index, { label: event.target.value })} /></label>
                  <label className="field-label">Data type<select className="plain-input" value={field.type} onChange={event => updateField(index, { type: event.target.value, options: ['select', 'radio'].includes(event.target.value) ? (field.options || []) : [] })}>{fieldTypes.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
                  <div style={{ display: 'flex', gap: 5 }}>
                    <button type="button" className="secondary-button" disabled={index === 0} aria-label="Move field up" onClick={() => updateScreen(selectedScreen.key, { fields: moveItem(selectedScreen.fields, index, -1) })}><ArrowUp size={15} /></button>
                    <button type="button" className="secondary-button" disabled={index === selectedScreen.fields.length - 1} aria-label="Move field down" onClick={() => updateScreen(selectedScreen.key, { fields: moveItem(selectedScreen.fields, index, 1) })}><ArrowDown size={15} /></button>
                    <button type="button" className="secondary-button" style={{ color: '#c53030' }} aria-label="Delete field" onClick={() => updateScreen(selectedScreen.key, { fields: selectedScreen.fields.filter((_, fieldIndex) => fieldIndex !== index) })}><X size={15} /></button>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 10, alignItems: 'end', marginTop: 10 }}>
                  <label className="field-label">Placeholder<input className="plain-input" maxLength={120} value={field.placeholder || ''} onChange={event => updateField(index, { placeholder: event.target.value })} /></label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 14 }}><input type="checkbox" checked={!!field.required} onChange={event => updateField(index, { required: event.target.checked })} /> Required</label>
                  {field.type === 'number' && <><label className="field-label">Minimum<input className="plain-input" type="number" value={field.min ?? ''} onChange={event => updateField(index, { min: event.target.value })} /></label><label className="field-label">Maximum<input className="plain-input" type="number" value={field.max ?? ''} onChange={event => updateField(index, { max: event.target.value })} /></label></>}
                  {field.type === 'textarea' && <label className="field-label">Rows<input className="plain-input" type="number" min="2" max="12" value={field.rows || 4} onChange={event => updateField(index, { rows: Number(event.target.value) })} /></label>}
                </div>
                {['select', 'radio'].includes(field.type) && <div style={{ marginTop: 12 }}>
                  <strong style={{ fontSize: 13 }}>Options</strong>
                  {(field.options || []).map((option, optionIndex) => <div key={optionIndex} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8, marginTop: 8 }}>
                    <input className="plain-input" aria-label="Option label" placeholder="Label" value={option.label} onChange={event => updateField(index, { options: field.options.map((item, i) => i === optionIndex ? { ...item, label: event.target.value } : item) })} />
                    <input className="plain-input" aria-label="Option value" placeholder="Value" value={option.value} onChange={event => updateField(index, { options: field.options.map((item, i) => i === optionIndex ? { ...item, value: event.target.value } : item) })} />
                    <button type="button" className="secondary-button" onClick={() => updateField(index, { options: field.options.filter((_, i) => i !== optionIndex) })}><X size={15} /></button>
                  </div>)}
                  <button type="button" className="secondary-button" style={{ marginTop: 8 }} onClick={() => updateField(index, { options: [...(field.options || []), { label: '', value: '' }] })}><Plus size={14} /> Add option</button>
                </div>}
              </div>)}
            </div> : <div className="empty-state" style={{ marginBottom: 16 }}>No fields configured for this screen.</div>}
            <form onSubmit={addField} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 150px auto', alignItems: 'end', gap: 10, padding: 14, background: 'var(--surface-alt, #f8fafc)', borderRadius: 8 }}>
              <label className="field-label">Field name<input className="plain-input" required maxLength={50} pattern="[A-Za-z][A-Za-z0-9_]*" placeholder="e.g. admissionNumber" value={fieldDraft.key} onChange={event => setFieldDraft(value => ({ ...value, key: event.target.value.toUpperCase() }))} /></label>
              <label className="field-label">Field label<input className="plain-input" required maxLength={80} placeholder="e.g. Admission number" value={fieldDraft.label} onChange={event => setFieldDraft(value => ({ ...value, label: event.target.value, key: value.key || fieldKeyFromLabel(event.target.value) }))} /></label>
              <label className="field-label">Data type<select className="plain-input" value={fieldDraft.type} onChange={event => setFieldDraft(value => ({ ...value, type: event.target.value, options: ['select', 'radio'].includes(event.target.value) ? value.options : [] }))}>{fieldTypes.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
              <button className="secondary-button"><Plus size={15} /> Add field</button>
              <label className="field-label">Placeholder<input className="plain-input" maxLength={120} value={fieldDraft.placeholder} onChange={event => setFieldDraft(value => ({ ...value, placeholder: event.target.value }))} /></label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 14 }}><input type="checkbox" checked={fieldDraft.required} onChange={event => setFieldDraft(value => ({ ...value, required: event.target.checked }))} /> Required</label>
              {fieldDraft.type === 'number' && <>
                <label className="field-label">Minimum<input className="plain-input" type="number" value={fieldDraft.min} onChange={event => setFieldDraft(value => ({ ...value, min: event.target.value }))} /></label>
                <label className="field-label">Maximum<input className="plain-input" type="number" value={fieldDraft.max} onChange={event => setFieldDraft(value => ({ ...value, max: event.target.value }))} /></label>
              </>}
              {fieldDraft.type === 'textarea' && <label className="field-label">Rows<input className="plain-input" type="number" min="2" max="12" value={fieldDraft.rows} onChange={event => setFieldDraft(value => ({ ...value, rows: Number(event.target.value) }))} /></label>}
              {['select', 'radio'].includes(fieldDraft.type) && <div style={{ gridColumn: '1 / -1' }}>
                <strong style={{ fontSize: 13 }}>Dropdown / radio options</strong>
                {fieldDraft.options.map((option, index) => <div key={index} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 8, marginTop: 8 }}>
                  <input className="plain-input" required aria-label="Option label" placeholder="Label" value={option.label} onChange={event => updateOption(index, { label: event.target.value })} />
                  <input className="plain-input" required aria-label="Option value" placeholder="Value" value={option.value} onChange={event => updateOption(index, { value: event.target.value })} />
                  <button type="button" className="secondary-button" onClick={() => removeOption(index)}><X size={15} /></button>
                </div>)}
                <button type="button" className="secondary-button" style={{ marginTop: 8 }} onClick={addOption}><Plus size={14} /> Add option</button>
              </div>}
            </form>
          </div>
        </>}
        <ErrorBox msg={err} />
        <div className="modal-actions"><button type="button" className="secondary-button" disabled={busy} onClick={() => setScreenModule(null)}>Cancel</button><button className="primary-button" disabled={busy} onClick={saveScreens}>{busy ? 'Saving…' : 'Save screens'}</button></div>
      </div>
    </div>}
  </>
}
