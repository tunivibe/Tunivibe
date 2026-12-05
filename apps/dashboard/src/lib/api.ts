export const apiBase = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api'

export interface HealthStatus {
  status: 'ok' | 'degraded'
  database: 'up' | 'down'
}

export async function getHealth(): Promise<HealthStatus> {
  const res = await fetch(`${apiBase}/health`)
  if (!res.ok) throw new Error(`API answered ${res.status}`)
  return res.json()
}
