const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1'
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
