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

export default function DatePicker({ value = '', onChange, placeholder = 'Choose a date', min = '', max = '' }) {
  const minV = min ? String(min).slice(0, 10) : '', maxV = max ? String(max).slice(0, 10) : ''
  const outside = d => { const v = toDateValue(d); return (minV && v < minV) || (maxV && v > maxV) }
  const wrapper = useRef(null)
  const selected = parseDateValue(value)
  const [open, setOpen] = useState(false)
  const [pickerView, setPickerView] = useState('days')
  const [month, setMonth] = useState(() => {
    const date = selected || parseDateValue(minV) || new Date()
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
    setPickerView('days')
  }
  const chooseMonth = selectedMonth => {
    setMonth(date => new Date(date.getFullYear(), selectedMonth, 1))
    setPickerView('days')
  }
  const chooseYear = selectedYear => {
    setMonth(date => new Date(selectedYear, date.getMonth(), 1))
    setPickerView('months')
  }
  const yearRangeStart = Math.floor(month.getFullYear() / 10) * 10 - 1
  const years = Array.from({ length: 12 }, (_, index) => yearRangeStart + index)

  return <div className="date-picker" ref={wrapper}>
    <button type="button" className={`date-picker-trigger ${selected ? 'has-value' : ''}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => {
      if (!open && selected) setMonth(new Date(selected.getFullYear(), selected.getMonth(), 1))
      if (!open) setPickerView('days')
      setOpen(state => !state)
    }}>
      <CalendarDays size={17} aria-hidden="true" />
      <span>{display || placeholder}</span>
      <ChevronRight className="date-picker-trigger-chevron" size={15} aria-hidden="true" />
    </button>
    {open && <div className="date-picker-popover" role="dialog" aria-label="Choose a date">
      <div className="date-picker-heading">
        {pickerView === 'days' && <button type="button" className="date-picker-nav" aria-label="Previous month" onClick={() => setMonth(date => new Date(date.getFullYear(), date.getMonth() - 1, 1))}><ChevronLeft size={17} /></button>}
        {pickerView === 'years' && <button type="button" className="date-picker-nav" aria-label="Previous years" onClick={() => setMonth(date => new Date(date.getFullYear() - 12, date.getMonth(), 1))}><ChevronLeft size={17} /></button>}
        <div className="date-picker-heading-selectors">
          {pickerView !== 'years' && <button type="button" onClick={() => setPickerView('months')}>{month.toLocaleDateString('en-US', { month: 'long' })}</button>}
          <button type="button" onClick={() => setPickerView('years')}>{pickerView === 'years' ? `${years[0]}–${years[11]}` : month.getFullYear()}</button>
        </div>
        {pickerView === 'days' && <button type="button" className="date-picker-nav" aria-label="Next month" onClick={() => setMonth(date => new Date(date.getFullYear(), date.getMonth() + 1, 1))}><ChevronRight size={17} /></button>}
        {pickerView === 'years' && <button type="button" className="date-picker-nav" aria-label="Next years" onClick={() => setMonth(date => new Date(date.getFullYear() + 12, date.getMonth(), 1))}><ChevronRight size={17} /></button>}
      </div>
      {pickerView === 'days' && <>
        <div className="date-picker-grid date-picker-weekdays">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
        <div className="date-picker-grid">
          {dayCells.map((day, index) => day
            ? <button type="button" key={day} className={`date-picker-day ${selected && selected.getFullYear() === month.getFullYear() && selected.getMonth() === month.getMonth() && selected.getDate() === day ? 'selected' : ''} ${toDateValue(new Date()) === toDateValue(new Date(month.getFullYear(), month.getMonth(), day)) ? 'today' : ''}`} disabled={!!outside(new Date(month.getFullYear(), month.getMonth(), day))} onClick={() => chooseDay(day)}>{day}</button>
            : <span className="date-picker-empty" key={`empty-${index}`} />)}
        </div>
      </>}
      {pickerView === 'months' && <div className="date-picker-choice-grid">
        {Array.from({ length: 12 }, (_, index) => <button type="button" key={index} className={index === month.getMonth() ? 'selected' : ''} onClick={() => chooseMonth(index)}>{new Date(2020, index, 1).toLocaleDateString('en-US', { month: 'short' })}</button>)}
      </div>}
      {pickerView === 'years' && <div className="date-picker-choice-grid">
        {years.map(year => <button type="button" key={year} className={year === month.getFullYear() ? 'selected' : ''} onClick={() => chooseYear(year)}>{year}</button>)}
      </div>}
      <div className="date-picker-footer">
        {pickerView !== 'days' && <button type="button" onClick={() => setPickerView(pickerView === 'years' ? 'months' : 'days')}>Back to {pickerView === 'years' ? 'months' : 'calendar'}</button>}
        {pickerView === 'days' && <button type="button" onClick={() => { setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1)); chooseDay(new Date().getDate()) }} disabled={month.getMonth() !== new Date().getMonth() || month.getFullYear() !== new Date().getFullYear() || !!outside(new Date())}>Today</button>}
        {pickerView === 'days' && selected && <button type="button" onClick={() => { onChange(''); setOpen(false) }}>Clear</button>}
      </div>
    </div>}
  </div>
}
