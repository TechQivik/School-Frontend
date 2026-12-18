import { CheckCircle2, Clock3, Wrench } from 'lucide-react'

const label = value => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase())

export default function MaintenanceHistoryPanel({ values }) {
  const history = values.history || []
  if (!history.length) return <div className="empty-state">No maintenance updates have been recorded yet.</div>
  return <div className="maintenance-timeline">
    {history.slice().reverse().map((entry, index) => {
      const done = entry.status === 'COMPLETED'
      return <article className="maintenance-timeline-entry" key={`${entry.at}-${index}`}>
        <span className={`maintenance-timeline-icon ${done ? 'complete' : ''}`}>{done ? <CheckCircle2 size={17} /> : <Wrench size={17} />}</span>
        <div className="maintenance-timeline-copy">
          <strong>{label(entry.status || 'Update')}</strong>
          <time><Clock3 size={13} />{entry.at ? new Date(entry.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Time unavailable'}</time>
          {entry.note && <p>{entry.note}</p>}
        </div>
      </article>
    })}
  </div>
}
