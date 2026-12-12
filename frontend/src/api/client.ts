import type {
  ApiErrorPayload,
  BookingRequest,
  BookingResponse,
  EventItem,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
} from '../types/api'

const API_BASE = '/api'

export class ApiError extends Error {
  readonly status: number
  readonly payload?: ApiErrorPayload

  constructor(message: string, status: number, payload?: ApiErrorPayload) {
    super(message)
    this.status = status
    this.payload = payload
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  let payload: T | ApiErrorPayload | undefined
  try {
    payload = await response.json() as T | ApiErrorPayload
  } catch {
    payload = undefined
  }

  if (!response.ok) {
    const errorPayload = payload as ApiErrorPayload | undefined
    const message = errorPayload?.error?.message ?? `Request failed (${response.status})`
    throw new ApiError(message, response.status, errorPayload)
  }

  return payload as T
}

export async function getEvents(): Promise<EventItem[]> {
  const response = await fetch(`${API_BASE}/events`)
  return parseResponse<EventItem[]>(response)
}

export async function login(request: LoginRequest): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  })
  return parseResponse<LoginResponse>(response)
}

export async function register(request: RegisterRequest): Promise<RegisterResponse> {
  const response = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  })
  return parseResponse<RegisterResponse>(response)
}

export async function getEvent(eventId: number): Promise<EventItem> {
  const response = await fetch(`${API_BASE}/events/${eventId}`)
  return parseResponse<EventItem>(response)
}

export async function bookTickets(
  eventId: number,
  request: BookingRequest,
  token: string,
): Promise<BookingResponse> {
  const response = await fetch(`${API_BASE}/events/${eventId}/bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(request),
  })
  return parseResponse<BookingResponse>(response)
}
