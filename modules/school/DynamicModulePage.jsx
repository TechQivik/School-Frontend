import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import PageHeader from '../../components/common/PageHeader'
import { NoAccess, usePerm, useTenant } from '../../components/common/ui'

export default function DynamicModulePage() {
  const { moduleKey, screenKey } = useParams()
  const tenant = useTenant()
  const { can, loaded } = usePerm(moduleKey)
  const moduleName = tenant?.moduleLabels?.[moduleKey] || moduleKey
  const screen = tenant?.moduleScreens?.[moduleKey]?.find(item => item.key === screenKey && item.isActive)
  const title = screen?.name || moduleName
  const hasModule = tenant?.modules?.includes(moduleKey)
  const [values, setValues] = useState({})
  useEffect(() => setValues({}), [moduleKey, screenKey])

  const updateValue = (field, value) => setValues(current => ({ ...current, [field.key]: value }))
  const renderField = field => {
    const common = {
      id: `${field.key}-${screenKey}`,
      name: field.key,
      required: field.required,
      placeholder: field.placeholder || undefined,
      value: values[field.key] ?? '',
      onChange: event => updateValue(field, event.target.value),
    }
    if (field.type === 'checkbox') return <label key={field.key} className="dynamic-field-checkbox">
      <input type="checkbox" name={field.key} required={field.required} checked={!!values[field.key]} onChange={event => updateValue(field, event.target.checked)} />
      <span>{field.label}{field.required ? ' *' : ''}</span>
    </label>
    if (field.type === 'select') return <label key={field.key} className="field-label" htmlFor={common.id}>{field.label}{field.required ? ' *' : ''}
      <select {...common} className="plain-input">
        <option value="">Select {field.label}</option>
        {(field.options || []).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
    if (field.type === 'radio') return <fieldset key={field.key} className="dynamic-field-radio">
      <legend>{field.label}{field.required ? ' *' : ''}</legend>
      {(field.options || []).map(option => <label key={option.value}>
        <input type="radio" name={field.key} required={field.required} value={option.value} checked={values[field.key] === option.value} onChange={event => updateValue(field, event.target.value)} />
        {option.label}
      </label>)}
    </fieldset>
    if (field.type === 'textarea') return <label key={field.key} className="field-label" htmlFor={common.id}>{field.label}{field.required ? ' *' : ''}
      <textarea {...common} className="plain-input" rows={field.rows || 4} />
    </label>
    return <label key={field.key} className="field-label" htmlFor={common.id}>{field.label}{field.required ? ' *' : ''}
      <input {...common} className="plain-input" type={field.type} min={field.type === 'number' ? field.min : undefined} max={field.type === 'number' ? field.max : undefined} />
    </label>
  }

  return <>
    <PageHeader title={title} description={screen ? moduleName : 'School module'} />
    {!loaded
      ? <section className="panel"><div className="notification-loading">Loading module access…</div></section>
      : !hasModule || !can('view')
      ? <NoAccess what={title} />
      : screenKey && !screen
        ? <section className="panel"><div className="empty-state">This screen is inactive or is no longer available.</div></section>
        : screen
          ? <section className="panel">
              {screen.fields?.length
                ? <div className="dynamic-screen-form">
                    <p className="muted-line">Configured fields for {screen.name}</p>
                    <form onSubmit={event => event.preventDefault()} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
                      {[...screen.fields].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)).map(renderField)}
                    </form>
                    <p className="muted-line">This screen displays its configured fields. Record submission and storage are not enabled for custom screens yet.</p>
                  </div>
                : <div className="empty-state">No fields have been configured for this screen yet. Ask your Super Admin to add fields in Module master.</div>}
            </section>
          : <section className="panel"><div className="empty-state">This module does not have a configured screen yet.</div></section>}
  </>
}
