const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1'
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method, credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) { const e = new Error(json.message || 'Request failed'); e.status = res.status; throw e }
  return json
}
