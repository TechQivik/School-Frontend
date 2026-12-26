import { useEffect, useState } from 'react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, OkBox } from '../../../components/common/ui'
import { api } from '../../../api/client'

// Per-school override of the modules/limits copied from the plan when the subscription was created.
export default function ModuleManagementPage() {
  const [subs, setSubs] = useState([]), [modules, setModules] = useState([]), [id, setId] = useState(''), [mods, setMods] = useState([]), [lim, setLim] = useState({}), [ok, setOk] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const load = async () => {
    setErr('')
    try {
      const [subscriptionResponse, moduleResponse] = await Promise.all([api('/subscriptions'), api('/modules')])
      setSubs(subscriptionResponse.data.items.filter(s => s.status === 'ACTIVE'))
      setModules(moduleResponse.data.items.filter(m => m.key !== 'MULTI_BRANCH'))   // Branches module is hidden for now (sheet 24 Dec #49)
    } catch (e) { setErr(e.message) }
  }
  useEffect(() => { load() }, [])
  const pick = v => { setId(v); setOk(''); const s = subs.find(x => x._id === v); setMods(s?.modules || []); setLim({ maxStudents: s?.maxStudents, maxBranches: s?.maxBranches }) }
  const toggle = key => setMods(x => x.includes(key) ? x.filter(y => y !== key) : [...x, key])
  const save = async () => { setBusy(true); setErr(''); setOk(''); try { await api(`/subscriptions/${id}`, { method: 'PATCH', body: { modules: mods, ...lim } }); setOk('Saved. The school sees the change on its next page load.'); await load() } catch (e) { setErr(e.message) } finally { setBusy(false) } }
  return <><PageHeader title="Module access" description="Switch individual modules on or off for one school, on top of its plan." />
    <div className="module-note"><strong>Plan defaults vs overrides</strong><span>Changing a plan later does not touch existing subscriptions. Use this screen to give or remove a module for a single school.</span></div>
    <OkBox msg={ok} /><ErrorBox msg={err} />
    <section className="panel"><label className="field-label" style={{ maxWidth: 420 }}>School subscription<select className="plain-input" value={id} onChange={e => pick(e.target.value)}><option value="">Select a school…</option>{subs.map(s => <option key={s._id} value={s._id}>{s.schoolId?.name} — {s.planId?.name}</option>)}</select></label>
      {id && <><div className="module-grid" style={{ marginTop: 18 }}>{modules.map(m => <div className="module-card" key={m.key}><div className="module-copy"><strong>{m.name}</strong>{!m.isActive && <span className="status-pill inactive">Inactive</span>}</div><button type="button" aria-label={`${mods.includes(m.key) ? 'Disable' : 'Enable'} ${m.name}`} className={`toggle ${mods.includes(m.key) ? 'on' : ''}`} disabled={!m.isActive} onClick={() => toggle(m.key)}><i /></button></div>)}</div>
        <div style={{ display: 'flex', gap: 14, marginTop: 18, alignItems: 'flex-end' }}>
          <label className="field-label">Max students<input className="plain-input" type="number" min="1" value={lim.maxStudents ?? ''} onChange={e => setLim({ ...lim, maxStudents: e.target.value })} /></label>
          <label className="field-label">Max branches<input className="plain-input" type="number" min="1" value={lim.maxBranches ?? ''} onChange={e => setLim({ ...lim, maxBranches: e.target.value })} /></label>
          <button className="primary-button" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button></div></>}</section></>
}
