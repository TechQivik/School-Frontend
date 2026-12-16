import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'

const pad = value => String(value).padStart(2, '0')
const toDateValue = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
const parseDateValue = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null
}

export default function DatePicker({ value = '', onChange, placeholder = 'Choose a date' }) {
  const wrapper = useRef(null)
  const selected = parseDateValue(value)
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => {
    const date = selected || new Date()
    return new Date(date.getFullYear(), date.getMonth(), 1)
  })

  useEffect(() => {
    const onPointerDown = event => {
      if (!wrapper.current?.contains(event.target)) setOpen(false)
    }
    const onKeyDown = event => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1)
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const offset = (firstDay.getDay() + 6) % 7
  const dayCells = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)]
  while (dayCells.length % 7) dayCells.push(null)
  const display = selected?.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

  const chooseDay = day => {
    onChange(toDateValue(new Date(month.getFullYear(), month.getMonth(), day)))
    setOpen(false)
  }

  return <div className="date-picker" ref={wrapper}>
    <button type="button" className={`date-picker-trigger ${selected ? 'has-value' : ''}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => {
      if (!open && selected) setMonth(new Date(selected.getFullYear(), selected.getMonth(), 1))
      setOpen(state => !state)
    }}>
      <CalendarDays size={17} aria-hidden="true" />
      <span>{display || placeholder}</span>
      <ChevronRight className="date-picker-trigger-chevron" size={15} aria-hidden="true" />
    </button>
    {open && <div className="date-picker-popover" role="dialog" aria-label="Choose a date">
      <div className="date-picker-heading">
        <button type="button" className="date-picker-nav" aria-label="Previous month" onClick={() => setMonth(date => new Date(date.getFullYear(), date.getMonth() - 1, 1))}><ChevronLeft size={17} /></button>
        <strong>{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong>
        <button type="button" className="date-picker-nav" aria-label="Next month" onClick={() => setMonth(date => new Date(date.getFullYear(), date.getMonth() + 1, 1))}><ChevronRight size={17} /></button>
      </div>
      <div className="date-picker-grid date-picker-weekdays">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
      <div className="date-picker-grid">
        {dayCells.map((day, index) => day
          ? <button type="button" key={day} className={`date-picker-day ${selected && selected.getFullYear() === month.getFullYear() && selected.getMonth() === month.getMonth() && selected.getDate() === day ? 'selected' : ''} ${toDateValue(new Date()) === toDateValue(new Date(month.getFullYear(), month.getMonth(), day)) ? 'today' : ''}`} onClick={() => chooseDay(day)}>{day}</button>
          : <span className="date-picker-empty" key={`empty-${index}`} />)}
      </div>
      <div className="date-picker-footer">
        <button type="button" onClick={() => chooseDay(new Date().getDate())} disabled={month.getMonth() !== new Date().getMonth() || month.getFullYear() !== new Date().getFullYear()}>Today</button>
        {selected && <button type="button" onClick={() => { onChange(''); setOpen(false) }}>Clear</button>}
      </div>
    </div>}
  </div>
}
