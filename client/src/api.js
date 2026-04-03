const base = import.meta.env.VITE_API_URL || ''

export async function predictMatch(payload) {
  const res = await fetch(`${base}/api/predictions/match`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || res.statusText || 'Request failed')
  return data
}

export async function mlHealth() {
  const res = await fetch(`${base}/api/predictions/health-ml`)
  return res.json()
}
