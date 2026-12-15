import type {
  ApiErrorPayload,
  AddSeatsRequest,
  BookingRequest,
  BookingResponse,
  EventCreateRequest,
  EventItem,
  EventUpdateRequest,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  RegisterResponse,
  MyBooking,
  CurrentUser,
} from '../types/api'

const API_BASE = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '')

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

export async function createEvent(
  request: EventCreateRequest,
  token: string,
): Promise<EventItem> {
  const response = await fetch(`${API_BASE}/events`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(request),
  })
  return parseResponse<EventItem>(response)
}

export async function updateEvent(
  eventId: number,
  request: EventUpdateRequest,
  token: string,
): Promise<EventItem> {
  const response = await fetch(`${API_BASE}/events/${eventId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(request),
  })
  return parseResponse<EventItem>(response)
}

export async function addSeats(
  eventId: number,
  request: AddSeatsRequest,
  token: string,
): Promise<EventItem> {
  const response = await fetch(`${API_BASE}/events/${eventId}/add-seats`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(request),
  })
  return parseResponse<EventItem>(response)
}

export async function deleteEvent(eventId: number, token: string): Promise<void> {
  const response = await fetch(`${API_BASE}/events/${eventId}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
  await parseResponse<void>(response)
}

export async function getMyBookings(token: string): Promise<MyBooking[]> {
  const response = await fetch(`${API_BASE}/users/me/bookings`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
  const payload = await parseResponse<MyBooking[] | { bookings?: MyBooking[] }>(response)
  if (Array.isArray(payload)) return payload
  return Array.isArray(payload.bookings) ? payload.bookings : []
}

export async function cancelBooking(bookingId: number, token: string): Promise<BookingResponse> {
  const response = await fetch(`${API_BASE}/users/me/bookings/${bookingId}/cancel`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
  return parseResponse<BookingResponse>(response)
}

export async function getCurrentUser(token: string): Promise<CurrentUser> {
  const response = await fetch(`${API_BASE}/auth/me`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
  return parseResponse<CurrentUser>(response)
}