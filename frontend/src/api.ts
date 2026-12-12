import type { ApiError, EventItem, User } from './types'

const API_BASE = '/api'

export async function getEvents(): Promise<EventItem[]> {
  const response = await fetch(`${API_BASE}/events`)
  if (!response.ok) throw await toApiError(response)
  return response.json()
}

export async function login(email: string, password: string): Promise<{ access_token: string; token_type: string }> {
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!response.ok) throw await toApiError(response)
  return response.json()
}

export async function getCurrentEvent(id: number): Promise<EventItem> {
  const response = await fetch(`${API_BASE}/events/${id}`)
  if (!response.ok) throw await toApiError(response)
  return response.json()
}

export async function bookTickets(id: number, tickets: number, token: string): Promise<{ id: number; tickets: number; total_price: string }> {
  const response = await fetch(`${API_BASE}/events/${id}/bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ tickets }),
  })
  if (!response.ok) throw await toApiError(response)
  return response.json()
}

async function toApiError(response: Response): Promise<Error & { status: number; payload?: ApiError }> {
  let payload: ApiError | undefined
  try {
    payload = await response.json()
  } catch {
    // Keep the status-based fallback below.
  }
  const message = payload?.error.message ?? `Request failed (${response.status})`
  return Object.assign(new Error(message), { status: response.status, payload })
}

export type SessionUser = User
export * from './api/client'
