const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1'
export const API_BASE = BASE
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method, credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) { const e = new Error(res.status === 404 && /^Route not found/.test(json.message || '') ? `${json.message}\n\nYour backend server is running OLD code. Stop it, then start it again from the updated Backend folder (npm run dev) and check /api/v1/health shows build "subscriptions-v2".` : (json.message || 'Request failed')); e.status = res.status; throw e }
  return json
}

// Downloads a file (e.g. an invoice PDF) from the API using the logged-in session.
export async function downloadFile(path, fallbackName = 'download') {
  const res = await fetch(BASE + path, { credentials: 'include' })
  if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.message || 'Download failed') }
  const cd = res.headers.get('content-disposition') || ''
  const star = cd.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  const name = (star ? decodeURIComponent(star) : cd.match(/filename="?([^";]+)"?/)?.[1]) || fallbackName
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

// Opens a file (e.g. a certificate PDF) in a new browser tab. The tab is opened first so pop-up blockers allow it.
export async function viewFile(path) {
  const w = window.open('', '_blank')
  try {
    const res = await fetch(BASE + path, { credentials: 'include' })
    if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.message || 'Could not open the file') }
    const url = URL.createObjectURL(await res.blob())
    if (w) w.location.href = url; else window.location.href = url
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (e) { w?.close(); throw e }
}
