import { useCallback, useEffect, useState } from 'react'
import { MessageCircle, Send } from 'lucide-react'
import PageHeader from '../../../components/common/PageHeader'
import { ErrorBox, Modal, OkBox } from '../../../components/common/ui'
import { api } from '../../../api/client'
import { useAuth } from '../../../context/AuthContext'
import { capWords } from '../../../utils/format'
import { isSchoolAdminRole } from '../../../utils/roles'

const CATEGORIES = [['ACADEMIC', 'Academic'], ['TEACHING', 'Teaching'], ['FACILITIES', 'Facilities'], ['TRANSPORT', 'Transport'], ['OTHER', 'Other']]
const STATUS_LABELS = { OPEN: 'Open', REVIEWED: 'Reviewed', RESOLVED: 'Resolved' }
const dateLabel = value => value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
const classLabel = value => value ? `${value.name || ''}${value.section ? ` - ${value.section}` : ''}` : 'School-wide'
const catLabel = key => CATEGORIES.find(([k]) => k === key)?.[1] || (key === 'GENERAL' ? 'Several categories' : key)
/** Category-wise ratings of a feedback (older feedback has one category + rating). */
const partsOf = item => item.ratings?.length ? item.ratings : [{ category: item.category, rating: item.rating, remark: '' }]
const RATING_TEXT = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']
function Stars({ value = 0, onChange, size = 20 }) {
  return <span className="fb-stars" role={onChange ? 'radiogroup' : undefined}>{[1, 2, 3, 4, 5].map(n => onChange
    ? <button key={n} type="button" className={n <= value ? 'on' : ''} style={{ fontSize: size }} aria-label={`${n} of 5`} onClick={() => onChange(n === value ? 0 : n)}>★</button>
    : <span key={n} className={n <= value ? 'on' : ''} style={{ fontSize: size }}>★</span>)}</span>
}
function RatingsTable({ item }) {
  return <div className="table-scroll"><table className="data-table fb-ratings"><thead><tr><th>Category</th><th>Rating</th><th>Remarks</th></tr></thead>
    <tbody>{partsOf(item).map(r => <tr key={r.category}><td><strong>{catLabel(r.category)}</strong></td><td><Stars value={r.rating} size={16} /> <small>{RATING_TEXT[r.rating]}</small></td><td style={{ whiteSpace: 'normal' }}>{r.remark || '—'}</td></tr>)}</tbody></table></div>
}

export default function FeedbackPage() {
  const { user } = useAuth()
  const isAdmin = isSchoolAdminRole(user)
  const isStaffInbox = isAdmin || user?.role === 'TEACHER'
  const needsStudent = user?.role === 'PARENT' || user?.role === 'STUDENT'
  const [items, setItems] = useState([])
  const [children, setChildren] = useState([])
  // each category (tab) gets its own stars + remark; only rated categories are sent
  const blankRatings = () => Object.fromEntries(CATEGORIES.map(([k]) => [k, { rating: 0, remark: '' }]))
  const [form, setForm] = useState({ subject: '', message: '', studentId: '' })
  const [ratings, setRatings] = useState(blankRatings)
  const [tab, setTab] = useState('ACADEMIC')
  const rated = CATEGORIES.filter(([k]) => ratings[k].rating > 0)
  const setRating = (k, patch) => setRatings(r => ({ ...r, [k]: { ...r[k], ...patch } }))
  const [review, setReview] = useState(null)
  const [reviewForm, setReviewForm] = useState({ status: 'REVIEWED', adminReply: '' })
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const response = await api('/school/feedback?limit=100')
      setItems(response.data.items)
      setErr('')
    } catch (error) { setErr(error.message) }
  }, [])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!needsStudent) return
    let active = true
    api('/school/my-children').then(response => {
      if (!active) return
      setChildren(response.data.items)
      setForm(current => ({ ...current, studentId: current.studentId || response.data.items[0]?._id || '' }))
    }).catch(error => active && setErr(error.message))
    return () => { active = false }
  }, [needsStudent])

  const submit = async event => {
    event.preventDefault()
    setBusy(true); setErr(''); setOk('')
    try {
      if (!rated.length) throw new Error('Give a star rating for at least one category.')
      const response = await api('/school/feedback', { method: 'POST', body: { subject: form.subject, message: form.message, studentId: form.studentId || undefined,
        ratings: rated.map(([k]) => ({ category: k, rating: ratings[k].rating, remark: ratings[k].remark })) } })
      setOk(response.message)
      setForm(current => ({ ...current, subject: '', message: '' })); setRatings(blankRatings()); setTab('ACADEMIC')
      await load()
    } catch (error) { setErr(error.message) } finally { setBusy(false) }
  }
  const openReview = item => {
    setReview(item)
    setReviewForm({ status: item.status === 'OPEN' ? 'REVIEWED' : item.status, adminReply: item.adminReply || '' })
  }
  const saveReview = async event => {
    event.preventDefault()
    if (!review) return
    setBusy(true); setErr(''); setOk('')
    try {
      const response = await api(`/school/feedback/${review._id}/review`, { method: 'PATCH', body: reviewForm })
      setOk(response.message); setReview(null); await load()
    } catch (error) { setErr(error.message) } finally { setBusy(false) }
  }

  return <>
    <PageHeader title="Feedback" description={isAdmin ? 'Review feedback from families, students, and teachers; reply and track resolution.' : user?.role === 'TEACHER' ? 'Review parent feedback from your school branch and share feedback with the school.' : 'Share feedback with your school and follow its status.'} />
    <ErrorBox msg={err} /><OkBox msg={ok} />
    {!isAdmin && <section className="panel" style={{ padding: 20, marginBottom: 18 }}>
      <div className="panel-heading"><div><h3>Send feedback</h3><p>Your feedback is private to you and the School Admin.</p></div><MessageCircle size={20} /></div>
      <form onSubmit={submit} style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
        {needsStudent && <label className="field-label">For student
          <select className="plain-input" required value={form.studentId} disabled={user?.role === 'STUDENT' || children.length === 1} onChange={event => setForm({ ...form, studentId: event.target.value })}>
            <option value="">Select a student</option>{children.map(child => <option key={child._id} value={child._id}>{capWords(child.name)}{child.className ? ` · ${child.className}` : ''}</option>)}
          </select>
        </label>}
        <div className="fb-rate" style={{ gridColumn: '1 / -1' }}>
          <span className="fb-rate-title">Rate each area <small>(tap a tab, give stars and a remark; rate as many as you like)</small></span>
          <div className="chip-row fb-tabs">{CATEGORIES.map(([k, label]) => <button type="button" key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}{ratings[k].rating ? ` · ${ratings[k].rating}★` : ''}</button>)}</div>
          <div className="fb-rate-box">
            <div className="fb-rate-row"><strong>{catLabel(tab)}</strong><Stars value={ratings[tab].rating} onChange={n => setRating(tab, { rating: n })} size={28} /><small>{ratings[tab].rating ? RATING_TEXT[ratings[tab].rating] : 'Not rated'}</small></div>
            <textarea className="plain-input" rows={2} maxLength={500} placeholder={`Remarks about ${catLabel(tab).toLowerCase()} (optional)`} value={ratings[tab].remark} onChange={e => setRating(tab, { remark: e.target.value })} />
          </div>
          <small className="muted-line">{rated.length ? `Rated: ${rated.map(([k, l]) => `${l} ${ratings[k].rating}★`).join(' · ')}` : 'No category rated yet.'}</small>
        </div>
        <label className="field-label" style={{ gridColumn: '1 / -1' }}>Subject (optional)
          <input className="plain-input" maxLength={120} value={form.subject} onChange={event => setForm({ ...form, subject: event.target.value })} placeholder="Briefly describe your feedback" />
        </label>
        <label className="field-label" style={{ gridColumn: '1 / -1' }}>Overall comments (optional)
          <textarea className="plain-input" maxLength={2000} rows={3} value={form.message} onChange={event => setForm({ ...form, message: event.target.value })} placeholder="Anything else you would like the school to know." />
        </label>
        <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
          <button className="primary-button" disabled={busy || (needsStudent && !form.studentId) || !rated.length}><Send size={15} /> {busy ? 'Sending…' : 'Send feedback'}</button>
        </div>
      </form>
    </section>}
    <section className="panel listing-panel">
      <div className="panel-heading"><div><h3>{isStaffInbox ? 'Feedback inbox' : 'Your feedback'}</h3><p>{items.length} {items.length === 1 ? 'record' : 'records'}</p></div></div>
      <div className="table-scroll"><table className="data-table">
        <thead><tr>{isStaffInbox && <th>From</th>}<th>Category ratings</th><th>Overall</th><th>Subject</th>{isStaffInbox && <><th>Student / class</th><th>Feedback</th></>}<th>Status</th><th>Last updated</th><th className="action-col">Action</th></tr></thead>
        <tbody>{items.map(item => <tr key={item._id}>
          {isStaffInbox && <td>{item.reporterUserId?.name || 'Unknown'}<br /><small>{item.reporterRole}</small></td>}
          <td>{partsOf(item).map(r => <div key={r.category} className="fb-cell"><span>{catLabel(r.category)}</span><Stars value={r.rating} size={13} /></div>)}</td>
          <td><strong>{item.rating} / 5</strong>{item.ratings?.length > 1 && <><br /><small>average</small></>}</td>
          <td><strong>{item.subject}</strong>{!isStaffInbox && <><br /><small>{item.message}</small></>}</td>
          {isStaffInbox && <><td>{item.studentId?.name ? <>{capWords(item.studentId.name)}<br /><small>{classLabel(item.classId)}</small></> : classLabel(item.classId)}</td><td style={{ minWidth: 250, whiteSpace: 'normal' }}>{item.message || partsOf(item).filter(r => r.remark).map(r => `${catLabel(r.category)}: ${r.remark}`).join(' · ') || '—'}</td></>}
          <td><span className={`status-pill ${item.status === 'RESOLVED' ? 'active' : item.status === 'OPEN' ? 'pending' : 'standard'}`}>{STATUS_LABELS[item.status] || item.status}</span>{!isAdmin && item.adminReply && <><br /><small>Admin: {item.adminReply}</small></>}</td>
          <td>{dateLabel(item.reviewedAt || item.createdAt)}</td>
          {isAdmin && <td className="action-col"><button className="secondary-button" style={{ height: 32, fontSize: 12 }} onClick={() => openReview(item)}>{item.status === 'OPEN' ? 'Review' : item.status === 'RESOLVED' ? 'View' : 'Update'}</button></td>}
          {!isAdmin && <td className="action-col"><button className="secondary-button" style={{ height: 32, fontSize: 12 }} onClick={() => setReview(item)}>View</button></td>}
        </tr>)}</tbody>
      </table>{!items.length && <div className="empty-state">{isStaffInbox ? 'No parent feedback has been submitted yet.' : 'You have not sent feedback yet.'}</div>}</div>
    </section>
    {review && <Modal title={!isAdmin || review.status === 'RESOLVED' ? 'Feedback' : 'Review feedback'} onClose={() => setReview(null)}>
      <div className="panel" style={{ padding: 14, marginBottom: 14 }}>
        <strong>{review.subject}</strong>{review.message && <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{review.message}</p>}
        <br /><small>{review.reporterUserId?.name || (isStaffInbox ? 'Unknown' : 'You')} · overall {review.rating}/5 · {dateLabel(review.createdAt)}</small>
      </div>
      <RatingsTable item={review} />
      {(!isAdmin || review.status === 'RESOLVED') ? <>
        <div className="panel" style={{ padding: 14, marginTop: 14 }}><strong>Status: {STATUS_LABELS[review.status] || review.status}</strong>{review.adminReply ? <p style={{ whiteSpace: 'pre-wrap', margin: '6px 0 0' }}>School reply: {review.adminReply}</p> : <p className="muted-line" style={{ margin: '6px 0 0' }}>No reply yet.</p>}</div>
        {isAdmin && <p className="muted-line">Resolved feedback is view-only.</p>}
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setReview(null)}>Close</button></div>
      </> : <form onSubmit={saveReview} style={{ marginTop: 14 }}>
        <label className="field-label">Status<select className="plain-input" value={reviewForm.status} onChange={event => setReviewForm({ ...reviewForm, status: event.target.value })}><option value="REVIEWED">Reviewed</option><option value="RESOLVED">Resolved</option></select></label>
        <label className="field-label">Reply to sender<textarea className="plain-input" required minLength={1} maxLength={2000} rows={4} value={reviewForm.adminReply} onChange={event => setReviewForm({ ...reviewForm, adminReply: event.target.value })} /></label>
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setReview(null)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save and notify'}</button></div>
      </form>}
    </Modal>}
  </>
}
