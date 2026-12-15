export type BookingStatus = 'confirmed' | 'cancelled'

export type EventItem = {
  id: number
  event_code: string
  title: string
  description: string | null
  starts_at: string
  seats_available: number
  ticket_price: string
}

export type User = {
  id: number
  email: string
  name: string
  role: 'user' | 'admin'
}

export type LoginRequest = {
  email: string
  password: string
}

export type LoginResponse = {
  access_token: string
  token_type: string
}

export type RegisterRequest = {
  email: string
  password: string
  name: string
}

export type RegisterResponse = {
  id: number
  email: string
  name: string
  role: 'user' | 'admin'
}

export type BookingRequest = {
  tickets: number
}

export type BookingResponse = {
  id: number
  user_id: number
  event_id: number
  tickets: number
  total_price: string
  status?: BookingStatus
}

export type ApiErrorPayload = {
  error: {
    code: string
    message: string
  }
}

export type EventCreateRequest = {
  event_code: string
  title: string
  description: string | null
  starts_at: string
  seats_available: number
  ticket_price: string
}

export type EventUpdateRequest = EventCreateRequest & {
  seats_available: number
}

export type AddSeatsRequest = {
  seats: number
}

export type MyBookingEventInfo = {
  id: number
  event_code: string
  title: string
  starts_at: string
}

export type MyBooking = {
  id: number
  user_id: number
  event_id: number
  tickets: number
  total_price: string
  status?: BookingStatus
  can_cancel?: boolean
  event: MyBookingEventInfo
}

export type CurrentUser = {
  id: number
  email: string
  name: string
  role: 'user' | 'admin'
  created_at: string
}