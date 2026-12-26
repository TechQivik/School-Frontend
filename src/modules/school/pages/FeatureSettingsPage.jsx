// School features: Government records (UDISE+ / APAAR), Online admission, Data privacy (DPDP Act 2023), WhatsApp alerts.
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { api, downloadFile } from '../../../api/client'
import PageHeader from '../../../components/common/PageHeader'

const TABS = [['gov', 'UDISE+ & APAAR'], ['admission', 'Online admission'], ['privacy', 'Data privacy (DPDP)'], ['whatsapp', 'WhatsApp alerts']]
const WA_EVENTS = [['ATTENDANCE', 'Attendance / reached school'], ['FEE_INVOICE', 'New fee invoice & payment'], ['FEE_DUE', 'Fee due reminder'], ['TRANSPORT', 'School bus alerts'], ['RESULTS', 'Results'], ['NOTICE', 'Notices'], ['HOMEWORK', 'Homework'], ['LEAVE', 'Leave decisions']]
const STATUS = { OPEN: 'Open', IN_PROGRESS: 'In progress', DONE: 'Done', REJECTED: 'Not possible' }
const fmt = d => d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''

export default function FeatureSettingsPage() {
  const [tab, setTab] = useState(() => new URLSearchParams(window.location.search).get('tab') || 'gov')
  const loc = useLocation()
  useEffect(() => { const t = new URLSearchParams(loc.search).get('tab'); if (t) setTab(t) }, [loc.search])
  const [s, setS] = useState(null), [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, setBusy] = useState(false)
  const load = () => api('/school/feature-settings').then(r => setS(r.data)).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])
  const save = async (part) => {
    setBusy(true); setErr(''); setOk('')
    try { const r = await api('/school/feature-settings', { method: 'PUT', body: part }); setOk(r.message); await load() } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return <>
    <PageHeader exportable={false} title="School features" description="Government records, online admission, data privacy and WhatsApp alerts." />
    <div className="fs-tabs">{TABS.map(([k, l]) => <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setOk(''); setErr('') }}>{l}</button>)}</div>
    {err && <div className="form-error" style={{ marginBottom: 12 }}>{err}</div>}{ok && <div className="inline-success">{ok}</div>}
    {!s ? <p className="muted-line">Loading…</p> : <>
      {tab === 'gov' && <GovTab s={s} save={save} busy={busy} />}
      {tab === 'admission' && <AdmissionTab s={s} save={save} busy={busy} />}
      {tab === 'privacy' && <PrivacyTab s={s} save={save} busy={busy} />}
      {tab === 'whatsapp' && <WhatsAppTab s={s} save={save} busy={busy} />}
    </>}
  </>
}

function GovTab({ s, save, busy }) {
  const [code, setCode] = useState(s.udiseCode || ''), [chk, setChk] = useState(null), [msg, setMsg] = useState('')
  useEffect(() => { api('/school/udise/check').then(r => setChk(r.data)).catch(() => {}) }, [])
  return <div className="fs-grid">
    <section className="panel" data-testid="gov">
      <h3>UDISE+ school code</h3>
      <p className="muted-line">The 11-digit code from the UDISE+ portal. It is printed on the export.</p>
      <div style={{ display: 'flex', gap: 8 }}><input className="plain-input" value={code} maxLength={11} placeholder="e.g. 33021234567" onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
        <button className="primary-button" disabled={busy} onClick={() => save({ udiseCode: code })}>Save</button></div>
      <h3 style={{ marginTop: 22 }}>Export for UDISE+</h3>
      <p className="muted-line">All active students in the UDISE+ (SDMS) column order: name, gender, DOB, parents, category, CWSN, class, PEN, APAAR ID … Opens in Excel. Aadhaar is masked (only the last 4 digits are kept).</p>
      <button className="secondary-button" onClick={() => downloadFile('/school/udise/export.csv', 'udise-plus-students.csv').then(() => setMsg('Downloaded.')).catch(e => setMsg(e.message))}>Download UDISE+ student data (CSV)</button>
      {msg && <p className="muted-line">{msg}</p>}
      <p className="muted-line" style={{ marginTop: 14 }}>Add APAAR ID, PEN, mother's name, category and other fields in <b>Students → Edit → Government records (UDISE+ / APAAR)</b>.</p>
    </section>
    <section className="panel">
      <h3>How complete are the records?</h3>
      {!chk ? <p className="muted-line">Checking…</p> : <>
        <p style={{ fontSize: 13 }}><b>{chk.complete}</b> of <b>{chk.total}</b> students have every required field.</p>
        <div className="fs-bars">{chk.missing.map(m => <div key={m.field}><span>{m.label}</span><i style={{ width: `${chk.total ? Math.round(100 * (chk.total - m.count) / chk.total) : 0}%` }} /><b>{m.count ? `${m.count} missing` : 'complete'}</b></div>)}</div>
        {!!chk.students.length && <details style={{ marginTop: 10 }}><summary className="muted-line">Students with missing fields ({chk.students.length})</summary>
          <div className="table-scroll" style={{ maxHeight: 260, overflowY: 'auto' }}><table className="data-table"><thead><tr><th>Student</th><th>Class</th><th>Missing</th></tr></thead>
            <tbody>{chk.students.map(x => <tr key={x.studentId}><td>{x.name} ({x.admissionNo})</td><td>{x.className}</td><td>{x.missing.join(', ')}</td></tr>)}</tbody></table></div></details>}
      </>}
    </section>
  </div>
}

function AdmissionTab({ s, save, busy }) {
  const [v, setV] = useState(s.onlineAdmission), [cls, setCls] = useState((s.onlineAdmission.classes || []).join('\n')), [qr, setQr] = useState('')
  const link = `${window.location.origin}/apply/${s.code}`
  useEffect(() => { api(`/school/qr.svg?text=${encodeURIComponent(link)}`).then(r => setQr(r.data?.svg || '')).catch(() => {}) }, [link])
  return <div className="fs-grid">
    <section className="panel" data-testid="admission">
      <h3>Online admission form</h3>
      <label className="tr-check"><input type="checkbox" checked={!!v.enabled} onChange={e => setV(x => ({ ...x, enabled: e.target.checked }))} /> Accept applications online</label>
      <label className="field-label" style={{ marginTop: 10 }}><span>Message on the form (dates, documents to bring…)</span><textarea className="plain-input" style={{ height: 80, padding: 10 }} value={v.note || ''} onChange={e => setV(x => ({ ...x, note: e.target.value }))} /></label>
      <label className="field-label" style={{ marginTop: 10 }}><span>Classes open for admission (one per line; blank = all classes of the school)</span><textarea className="plain-input" style={{ height: 120, padding: 10 }} value={cls} onChange={e => setCls(e.target.value)} placeholder={'LKG\nUKG\nClass 1\nClass 6\nClass 11'} /></label>
      <button className="primary-button" style={{ marginTop: 12 }} disabled={busy} onClick={() => save({ onlineAdmission: { ...v, classes: cls.split('\n').map(x => x.trim()).filter(Boolean) } })}>Save</button>
    </section>
    <section className="panel">
      <h3>Share the form</h3>
      <p className="muted-line">Put this link on your website, WhatsApp or Google profile. Print the QR on banners and notices. Applications arrive in <b>Admissions</b> (source: Online) and you get a notification.</p>
      <div className="fs-link"><input className="plain-input" readOnly value={link} onFocus={e => e.target.select()} /><button className="secondary-button" onClick={() => navigator.clipboard?.writeText(link)}>Copy</button><a className="secondary-button" href={link} target="_blank" rel="noreferrer">Open</a></div>
      {qr && <div className="fs-qr" dangerouslySetInnerHTML={{ __html: qr }} />}
      {!v.enabled && <p className="form-error">The form is closed. Tick "Accept applications online" and save.</p>}
    </section>
  </div>
}

function PrivacyTab({ s, save, busy }) {
  const [v, setV] = useState(s.privacy), [reqs, setReqs] = useState([]), [policy, setPolicy] = useState('')
  const loadReqs = () => api('/school/privacy/requests').then(r => setReqs(r.data.items || [])).catch(() => {})
  useEffect(() => { loadReqs(); api('/school/privacy/policy').then(r => setPolicy(r.data.text)).catch(() => {}) }, [])
  const set = (k, x) => setV(o => ({ ...o, [k]: x }))
  const update = async (id, status) => { const response = window.prompt('Reply to the parent (optional):', '') ?? ''; await api(`/school/privacy/requests/${id}`, { method: 'PUT', body: { status, response } }); loadReqs() }
  return <div className="fs-grid">
    <section className="panel" data-testid="privacy">
      <h3>Privacy notice (DPDP Act 2023)</h3>
      <p className="muted-line">Parents accept this notice in the app before using it (consent for their child's data). If you change it, parents are asked to accept the new version.</p>
      <div className="form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <label className="field-label"><span>Grievance officer name</span><input className="plain-input" value={v.contactName || ''} onChange={e => set('contactName', e.target.value)} /></label>
        <label className="field-label"><span>Grievance e-mail</span><input className="plain-input" value={v.contactEmail || ''} onChange={e => set('contactEmail', e.target.value)} /></label>
        <label className="field-label"><span>Grievance phone</span><input className="plain-input" value={v.contactPhone || ''} onChange={e => set('contactPhone', e.target.value)} /></label>
        <label className="field-label"><span>Keep data after a student leaves (years)</span><input className="plain-input" type="number" min="1" max="20" value={v.retentionYears ?? 3} onChange={e => set('retentionYears', Number(e.target.value))} /></label>
      </div>
      <label className="field-label" style={{ marginTop: 10 }}><span>Anything else parents should know (e.g. CCTV, photos on the website)</span><textarea className="plain-input" style={{ height: 70, padding: 10 }} value={v.extraText || ''} onChange={e => set('extraText', e.target.value)} /></label>
      <button className="primary-button" style={{ marginTop: 12 }} disabled={busy} onClick={() => save({ privacy: v })}>Save · current version {s.privacy.version}</button>
      <details style={{ marginTop: 12 }}><summary className="muted-line">Preview the notice parents see</summary><pre className="fs-policy">{policy}</pre></details>
      <p className="muted-line">Public link: <a href={`/privacy/${s.code}`} target="_blank" rel="noreferrer">{window.location.origin}/privacy/{s.code}</a></p>
    </section>
    <section className="panel">
      <h3>Parents' data requests</h3>
      <p className="muted-line">Requests to correct or delete data (and copies downloaded by parents). Reply within 30 days.</p>
      {!reqs.length ? <p className="muted-line">No requests yet.</p> : <ul className="tr-hist" data-testid="data-requests">{reqs.map(r => <li key={r._id}>
        <b>{r.type === 'EXPORT' ? 'Copy of data downloaded' : r.type === 'DELETION' ? 'Deletion request' : 'Correction request'}</b> · {r.userName} · {fmt(r.createdAt)} · <span className={`tr-ack ${r.status === 'DONE' ? 'ACKNOWLEDGED' : r.status === 'REJECTED' ? 'EXPIRED' : 'PENDING'}`}>{STATUS[r.status]}</span>
        {r.details && <div>{r.details}</div>}{r.response && <div className="muted-line">Reply: {r.response}</div>}
        {['OPEN', 'IN_PROGRESS'].includes(r.status) && r.type !== 'EXPORT' && <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
          <button className="secondary-button" onClick={() => update(r._id, 'IN_PROGRESS')}>In progress</button><button className="secondary-button" onClick={() => update(r._id, 'DONE')}>Done</button><button className="secondary-button" onClick={() => update(r._id, 'REJECTED')}>Not possible</button></div>}
      </li>)}</ul>}
    </section>
  </div>
}

function WhatsAppTab({ s, save, busy }) {
  const [v, setV] = useState(s.whatsapp), [phone, setPhone] = useState(''), [msg, setMsg] = useState(''), [log, setLog] = useState(null)
  const loadLog = () => api('/school/whatsapp/log').then(r => setLog(r.data)).catch(() => {})
  useEffect(() => { loadLog() }, [])
  const toggle = e => setV(x => ({ ...x, events: x.events.includes(e) ? x.events.filter(y => y !== e) : [...x.events, e] }))
  const test = async () => { setMsg(''); try { const r = await api('/school/whatsapp/test', { method: 'POST', body: { phone } }); setMsg(r.message); loadLog() } catch (e) { setMsg(e.message) } }
  return <div className="fs-grid">
    <section className="panel" data-testid="whatsapp">
      <h3>WhatsApp alerts (Meta WhatsApp Cloud API)</h3>
      <p className={s.whatsapp.serverReady ? 'muted-line' : 'form-error'}>{s.whatsapp.serverReady ? 'Server is connected to WhatsApp.' : 'Not connected yet: add WHATSAPP_TOKEN and WHATSAPP_PHONE_ID in Hostinger → backend → Environment variables, then redeploy.'}</p>
      <label className="tr-check"><input type="checkbox" checked={!!v.enabled} onChange={e => setV(x => ({ ...x, enabled: e.target.checked }))} /> Send these alerts to parents on WhatsApp too</label>
      <div className="fs-checks">{WA_EVENTS.map(([k, l]) => <label key={k}><input type="checkbox" checked={v.events.includes(k)} onChange={() => toggle(k)} /> {l}</label>)}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 10, marginTop: 10 }}>
        <label className="field-label"><span>Approved template name</span><input className="plain-input" value={v.template} onChange={e => setV(x => ({ ...x, template: e.target.value.trim() }))} /></label>
        <label className="field-label"><span>Template language</span><input className="plain-input" value={v.language} onChange={e => setV(x => ({ ...x, language: e.target.value.trim() }))} /></label>
        <label className="field-label"><span>Max messages / day</span><input className="plain-input" type="number" value={v.dailyLimit} onChange={e => setV(x => ({ ...x, dailyLimit: Number(e.target.value) }))} /></label>
      </div>
      <p className="muted-line">The template needs 2 variables: {'{{1}}'} = title, {'{{2}}'} = message (category Utility). Meta charges per message; the daily limit protects you.</p>
      <button className="primary-button" disabled={busy} onClick={() => save({ whatsapp: v })}>Save</button>
      <h3 style={{ marginTop: 20 }}>Send a test message</h3>
      <div style={{ display: 'flex', gap: 8 }}><input className="plain-input" placeholder="10-digit mobile number" value={phone} onChange={e => setPhone(e.target.value)} /><button className="secondary-button" onClick={test}>Send test</button></div>
      {msg && <p className="muted-line">{msg}</p>}
    </section>
    <section className="panel">
      <h3>Recent WhatsApp messages</h3>
      {log && <p className="muted-line">Last 24 hours: {log.sent24} sent · {log.failed24} failed</p>}
      {!log?.items?.length ? <p className="muted-line">Nothing sent yet.</p> : <div className="table-scroll" style={{ maxHeight: 380, overflowY: 'auto' }}><table className="data-table"><thead><tr><th>Time</th><th>To</th><th>Alert</th><th>Status</th></tr></thead>
        <tbody>{log.items.map(i => <tr key={i._id}><td>{fmt(i.createdAt)}</td><td>{i.to}</td><td>{i.title}</td><td title={i.error || ''} style={{ color: i.status === 'SENT' ? '#16a34a' : '#dc2626', fontWeight: 700 }}>{i.status}{i.error ? ' ⓘ' : ''}</td></tr>)}</tbody></table></div>}
    </section>
  </div>
}
