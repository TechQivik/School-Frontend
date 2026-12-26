// Display + input helpers shared by every school screen.
// Same rules as Backend/src/utils/normalize.js, so what the user sees while typing, in lists and in dropdowns
// is what is stored ("grade 5" -> "Grade 5", section "b" -> "B").
const WORD_KEYS = new Set(['name', 'applicantName', 'guardianName', 'driverName', 'title', 'category', 'occupation', 'qualification', 'appliedClass', 'term', 'activity', 'position'])
const FIRST_KEYS = new Set(['reason', 'description', 'notes', 'body', 'address'])
const UPPER_KEYS = new Set(['section'])

export const capWords = s => String(s ?? '').replace(/(^|[\s(\-/])([a-z])/g, (_, p, c) => p + c.toUpperCase())
export const capFirst = s => String(s ?? '').replace(/^(\s*)([a-z])/, (_, p, c) => p + c.toUpperCase())

// Normalise one field value by its key (used on typing and for showing saved data).
export function normText(key, v) {
  if (typeof v !== 'string') return v
  if (UPPER_KEYS.has(key)) return v.toUpperCase()
  if (WORD_KEYS.has(key)) return capWords(v)
  if (FIRST_KEYS.has(key)) return capFirst(v)
  return v
}

// Class label used in every list / dropdown: "1B", "Grade 5 - A".
export const classLabel = c => {
  if (!c) return '—'
  const name = capWords(c.name), sec = String(c.section || '').trim().toUpperCase()
  const base = !sec ? name : name.length <= 3 ? `${name}${sec}` : `${name} - ${sec}`
  return c.group ? `${base} · ${c.group}` : base   // 11A · Bio-Maths
}

// Classes offered in dropdowns. A Group (Bio-Maths ...) exists only for the senior classes.
const nth = n => `${n}${[, 'st', 'nd', 'rd'][n % 10 > 3 || [11, 12, 13].includes(n % 100) ? 0 : n % 10] || 'th'}`
export const CLASS_OPTIONS = [['Pre-KG', 'Pre-KG'], ['LKG', 'LKG'], ['UKG', 'UKG'], ...Array.from({ length: 12 }, (_, i) => [String(i + 1), `${nth(i + 1)} Std`])]
export const isSenior = n => /^(grade|class|std|standard)?(11|12|xi|xii)(th)?$/.test(String(n || '').toLowerCase().replace(/[^a-z0-9]/g, ''))

// Times are stored as 24h "HH:MM"; older records may hold things like "8.50".
export const toTimeInput = v => {
  const m = String(v ?? '').trim().match(/^(\d{1,2})[.:](\d{1,2})$/)
  return m ? `${m[1].padStart(2, '0')}:${m[2].padStart(2, '0')}` : ''
}
export const fmtTime = v => {
  const t = toTimeInput(v)
  if (!t) return v || '—'
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}
