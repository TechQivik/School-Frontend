// AI insights: early warnings (attendance / marks / fees), lowest classes and a short AI briefing with actions.
import { useEffect, useState } from 'react'
import { Sparkles, RefreshCw } from 'lucide-react'
import { api } from '../../../api/client'

const LEVEL = { HIGH: ['#fee2e2', '#b91c1c', 'High'], MEDIUM: ['#fef3c7', '#b45309', 'Medium'], LOW: ['#e0f2fe', '#0369a1', 'Low'] }

export default function AiInsightsPanel() {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [all, setAll] = useState(false)
  const load = (refresh) => { setBusy(true); setErr(''); api(`/school/ai/insights${refresh ? '?refresh=1' : ''}`).then(r => setD(r.data)).catch(e => setErr(e.message)).finally(() => setBusy(false)) }
  useEffect(() => { load(false) }, [])
  if (err && /module|access|permission/i.test(err)) return null
  const list = all ? d?.atRisk || [] : (d?.atRisk || []).slice(0, 6)
  return <section className="panel ai-ins" data-testid="ai-insights">
    <div className="ai-ins-head"><div><h3><Sparkles size={17} /> AI insights</h3><small>{d ? `Updated ${new Date(d.generatedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}${d.ai ? '' : ' · basic summary (AI off)'}` : 'Checking attendance, marks and fees…'}</small></div>
      <button className="secondary-button" disabled={busy} onClick={() => load(true)}><RefreshCw size={14} /> {busy ? 'Working…' : 'Refresh'}</button></div>
    {err && <p className="form-error">{err}</p>}
    {d && <>
      <p className="ai-ins-sum">{d.summary}</p>
      {!!d.actions.length && <ol className="ai-ins-act">{d.actions.map(a => <li key={a}>{a}</li>)}</ol>}
      <div className="ai-ins-kpi">
        <div><b>{d.stats.attendance ?? '—'}%</b><span>attendance (30 days){d.stats.attendancePrev != null ? ` · was ${d.stats.attendancePrev}%` : ''}</span></div>
        <div><b>{d.stats.atRiskTotal}</b><span>students need attention ({d.stats.atRiskHigh} high)</span></div>
        {d.stats.feesOverdue != null && <div><b>₹{Number(d.stats.feesOverdue || 0).toLocaleString('en-IN')}</b><span>fees overdue · {d.stats.feeDefaulters} families &gt; 30 days</span></div>}
      </div>
      {!!d.atRisk.length && <><h4>Students to follow up</h4>
        <div className="table-scroll ai-ins-table"><table className="data-table"><thead><tr><th>Student</th><th>Class</th><th>Why</th><th>Level</th></tr></thead>
          <tbody>{list.map(x => <tr key={x.studentId}><td>{x.name}{x.admissionNo ? ` (${x.admissionNo})` : ''}</td><td>{x.className}</td><td>{x.reasons.join(' · ')}</td>
            <td><span className="ai-lvl" style={{ background: LEVEL[x.level][0], color: LEVEL[x.level][1] }}>{LEVEL[x.level][2]}</span></td></tr>)}</tbody></table></div>
        {d.atRisk.length > 6 && <button className="link-button" onClick={() => setAll(a => !a)}>{all ? 'Show less' : `Show all ${d.atRisk.length}`}</button>}</>}
      {!!d.classTrend.length && <><h4>Classes with the lowest attendance</h4><div className="fs-bars">{d.classTrend.slice(0, 5).map(c => <div key={c.className}><span>{c.className}</span><i style={{ width: `${c.attendance || 0}%` }} /><b>{c.attendance ?? '—'}%</b></div>)}</div></>}
    </>}
  </section>
}
