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

export type ApiError = {
  error: {
    code: string
    message: string
  }
}
