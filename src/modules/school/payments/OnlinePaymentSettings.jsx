import { useEffect, useState } from 'react'
import { Copy } from 'lucide-react'
import { ErrorBox, OkBox, fmtDateTime } from '../../../components/common/ui'
import { api } from '../../../api/client'

// School Settings → Online payments: the school's own Razorpay account. Fee money goes straight to it.
export default function OnlinePaymentSettings() {
  const [s, setS] = useState(null), [f, setF] = useState({ keyId: '', keySecret: '', webhookSecret: '', enabled: false })
  const [ok, setOk] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const apply = x => { setS(x); setF({ keyId: x.keyId || '', keySecret: '', webhookSecret: '', enabled: !!x.enabled }) }
  useEffect(() => { api('/school/payment-settings').then(r => apply(r.data.settings)).catch(e => setErr(e.message)) }, [])
  const save = async e => {
    e.preventDefault(); setBusy(true); setOk(''); setErr('')
    const body = { enabled: f.enabled, keyId: f.keyId.trim() }
    if (f.keySecret.trim()) body.keySecret = f.keySecret.trim()
    if (f.webhookSecret.trim()) body.webhookSecret = f.webhookSecret.trim()
    try { const r = await api('/school/payment-settings', { method: 'PUT', body }); apply(r.data.settings); setOk(r.message) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const mode = /^rzp_live_/.test(f.keyId) ? 'LIVE' : /^rzp_test_/.test(f.keyId) ? 'TEST' : ''
  const copy = async t => { try { await navigator.clipboard.writeText(t); setOk('Webhook URL copied.') } catch { setErr('Could not copy. Select the text and copy it.') } }
  return <section className="panel" style={{ marginTop: 17 }}>
    <div className="panel-heading"><div><h3>Online payments (Razorpay)</h3><p>Parents pay fees in the app with UPI, card or net banking. The money goes straight to your school's Razorpay account.</p></div>
      {s && <span className="status-pill" style={s.enabled ? undefined : { background: '#f1f5f9', color: '#64748b' }}>{s.enabled ? `On · ${s.mode === 'LIVE' ? 'Live' : 'Test'}` : 'Off'}</span>}</div>
    {s && <form onSubmit={save} style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 14, marginTop: 18 }}>
      <label className="field-label">Key ID<input className="plain-input" placeholder="rzp_test_… or rzp_live_…" value={f.keyId} onChange={e => setF({ ...f, keyId: e.target.value.trim() })} autoComplete="off" />
        {mode && <small style={{ fontWeight: 500, color: mode === 'LIVE' ? '#15803d' : '#1d4ed8' }}>{mode === 'LIVE' ? 'Live key – real money' : 'Test key – no real money'}</small>}</label>
      <label className="field-label">Key secret<input className="plain-input" type="password" placeholder={s.hasKeySecret ? 'Saved – type a new one only to change it' : 'Paste the Key secret'} value={f.keySecret} onChange={e => setF({ ...f, keySecret: e.target.value })} autoComplete="new-password" /></label>
      <label className="field-label">Webhook secret (optional)<input className="plain-input" type="password" placeholder={s.hasWebhookSecret ? 'Saved – type a new one only to change it' : 'The secret you set on the Razorpay webhook'} value={f.webhookSecret} onChange={e => setF({ ...f, webhookSecret: e.target.value })} autoComplete="new-password" /></label>
      <label className="field-label">Webhook URL (paste in Razorpay → Webhooks)
        <span style={{ display: 'flex', gap: 6 }}><input className="plain-input" readOnly value={s.webhookUrl} onFocus={e => e.target.select()} /><button type="button" className="secondary-button" onClick={() => copy(s.webhookUrl)} aria-label="Copy webhook URL"><Copy size={14} /></button></span>
        <small style={{ fontWeight: 400, color: '#64748b' }}>Events: payment_link.paid, order.paid. Optional – payments are also confirmed without it.</small></label>
      <label style={{ gridColumn: '1/-1', display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, fontWeight: 600 }}>
        <button type="button" className={`toggle ${f.enabled ? 'on' : ''}`} onClick={() => setF({ ...f, enabled: !f.enabled })} aria-pressed={f.enabled} aria-label="Turn online payment on or off"><i /></button>
        Let parents pay fees online</label>
      <div style={{ gridColumn: '1/-1', fontSize: 12, color: '#64748b', lineHeight: 1.6 }}>
        Where to find the keys: Razorpay Dashboard → Account &amp; Settings → API keys → Generate key. Start with Test mode keys, try one payment, then switch to Live keys.
        The Key secret is saved encrypted and is never shown again.{s.updatedAt ? ` Last changed ${fmtDateTime(s.updatedAt)}.` : ''}
      </div>
      <div style={{ gridColumn: '1/-1' }}><OkBox msg={ok} /><ErrorBox msg={err} /><button className="primary-button" disabled={busy}>{busy ? 'Checking keys with Razorpay…' : 'Save online payment settings'}</button></div>
    </form>}
    {!s && <ErrorBox msg={err} />}
  </section>
}
