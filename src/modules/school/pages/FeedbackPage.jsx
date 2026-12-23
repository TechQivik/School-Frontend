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

export default function FeedbackPage() {
  const { user } = useAuth()
  const isAdmin = isSchoolAdminRole(user)
  const needsStudent = user?.role === 'PARENT' || user?.role === 'STUDENT'
  const [items, setItems] = useState([])
  const [children, setChildren] = useState([])
  const [form, setForm] = useState({ category: 'ACADEMIC', rating: '5', subject: '', message: '', studentId: '' })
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
      const response = await api('/school/feedback', { method: 'POST', body: { ...form, rating: Number(form.rating), studentId: form.studentId || undefined } })
      setOk(response.message)
      setForm(current => ({ ...current, subject: '', message: '' }))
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
    <PageHeader title="Feedback" description={isAdmin ? 'Review feedback from families, students, and teachers; reply and track resolution.' : 'Share feedback with your school and follow its status.'} />
    <ErrorBox msg={err} /><OkBox msg={ok} />
    {!isAdmin && <section className="panel" style={{ padding: 20, marginBottom: 18 }}>
      <div className="panel-heading"><div><h3>Send feedback</h3><p>Your feedback is private to you and the School Admin.</p></div><MessageCircle size={20} /></div>
      <form onSubmit={submit} style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
        {needsStudent && <label className="field-label">For student
          <select className="plain-input" required value={form.studentId} disabled={user?.role === 'STUDENT' || children.length === 1} onChange={event => setForm({ ...form, studentId: event.target.value })}>
            <option value="">Select a student</option>{children.map(child => <option key={child._id} value={child._id}>{capWords(child.name)}{child.className ? ` · ${child.className}` : ''}</option>)}
          </select>
        </label>}
        <label className="field-label">Category
          <select className="plain-input" value={form.category} onChange={event => setForm({ ...form, category: event.target.value })}>{CATEGORIES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
        </label>
        <label className="field-label">Rating
          <select className="plain-input" value={form.rating} onChange={event => setForm({ ...form, rating: event.target.value })}>{[5, 4, 3, 2, 1].map(value => <option key={value} value={value}>{value} / 5{value === 5 ? ' · Excellent' : value === 1 ? ' · Needs attention' : ''}</option>)}</select>
        </label>
        <label className="field-label" style={{ gridColumn: '1 / -1' }}>Subject
          <input className="plain-input" required minLength={3} maxLength={120} value={form.subject} onChange={event => setForm({ ...form, subject: event.target.value })} placeholder="Briefly describe your feedback" />
        </label>
        <label className="field-label" style={{ gridColumn: '1 / -1' }}>Details
          <textarea className="plain-input" required minLength={10} maxLength={2000} rows={4} value={form.message} onChange={event => setForm({ ...form, message: event.target.value })} placeholder="Tell us what went well or what could be improved (10–2000 characters)." />
        </label>
        <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
          <button className="primary-button" disabled={busy || (needsStudent && !form.studentId)}><Send size={15} /> {busy ? 'Sending…' : 'Send feedback'}</button>
        </div>
      </form>
    </section>}
    <section className="panel listing-panel">
      <div className="panel-heading"><div><h3>{isAdmin ? 'Feedback inbox' : 'Your feedback'}</h3><p>{items.length} {items.length === 1 ? 'record' : 'records'}</p></div></div>
      <div className="table-scroll"><table className="data-table">
        <thead><tr>{isAdmin && <th>From</th>}<th>Category</th><th>Rating</th><th>Subject</th>{isAdmin && <><th>Student / class</th><th>Feedback</th></>}<th>Status</th><th>Last updated</th>{isAdmin && <th className="action-col">Action</th>}</tr></thead>
        <tbody>{items.map(item => <tr key={item._id}>
          {isAdmin && <td>{item.reporterUserId?.name || 'Unknown'}<br /><small>{item.reporterRole}</small></td>}
          <td>{CATEGORIES.find(([key]) => key === item.category)?.[1] || item.category}</td>
          <td><strong>{item.rating} / 5</strong></td>
          <td><strong>{item.subject}</strong>{!isAdmin && <><br /><small>{item.message}</small></>}</td>
          {isAdmin && <><td>{item.studentId?.name ? <>{capWords(item.studentId.name)}<br /><small>{classLabel(item.classId)}</small></> : classLabel(item.classId)}</td><td style={{ minWidth: 250, whiteSpace: 'normal' }}>{item.message}</td></>}
          <td><span className={`status-pill ${item.status === 'RESOLVED' ? 'active' : item.status === 'OPEN' ? 'pending' : 'standard'}`}>{STATUS_LABELS[item.status] || item.status}</span>{!isAdmin && item.adminReply && <><br /><small>Admin: {item.adminReply}</small></>}</td>
          <td>{dateLabel(item.reviewedAt || item.createdAt)}</td>
          {isAdmin && <td className="action-col"><button className="secondary-button" style={{ height: 32, fontSize: 12 }} onClick={() => openReview(item)}>{item.status === 'OPEN' ? 'Review' : 'Update'}</button></td>}
        </tr>)}</tbody>
      </table>{!items.length && <div className="empty-state">{isAdmin ? 'No feedback has been submitted yet.' : 'You have not sent feedback yet.'}</div>}</div>
    </section>
    {review && <Modal title="Review feedback" onClose={() => setReview(null)}>
      <div className="panel" style={{ padding: 14, marginBottom: 14 }}>
        <strong>{review.subject}</strong><p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{review.message}</p>
        <small>{review.reporterUserId?.name || 'Unknown'} · {review.rating}/5 · {CATEGORIES.find(([key]) => key === review.category)?.[1] || review.category}</small>
      </div>
      <form onSubmit={saveReview}>
        <label className="field-label">Status<select className="plain-input" value={reviewForm.status} onChange={event => setReviewForm({ ...reviewForm, status: event.target.value })}><option value="REVIEWED">Reviewed</option><option value="RESOLVED">Resolved</option></select></label>
        <label className="field-label">Reply to sender<textarea className="plain-input" required minLength={1} maxLength={2000} rows={4} value={reviewForm.adminReply} onChange={event => setReviewForm({ ...reviewForm, adminReply: event.target.value })} /></label>
        <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setReview(null)}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save and notify'}</button></div>
      </form>
    </Modal>}
  </>
}
