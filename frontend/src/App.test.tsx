import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { getEvents } from './api/client'

vi.mock('./api/client', () => ({
  getEvents: vi.fn(),
  getEvent: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
  bookTickets: vi.fn(),
}))

const event = {
  id: 42,
  event_code: 'RED-042',
  title: 'Red Stage Test',
  description: 'A live event used by the UI contract tests.',
  starts_at: '2027-02-14T20:30:00Z',
  seats_available: 6,
  ticket_price: '25.50',
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(getEvents).mockResolvedValue([event])
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('event ticket UI', () => {
  it('renders events returned by GET /events', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Legacy fetch is not the API client')))

    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Red Stage Test' })).toBeInTheDocument()
    expect(screen.getByText('RED-042')).toBeInTheDocument()
    expect(screen.getByText('6 seats left')).toBeInTheDocument()
  })

  it('updates the subtotal when the ticket stepper changes', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Legacy fetch is not the API client')))
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    await user.click(screen.getByRole('button', { name: /get tickets/i }))

    expect(screen.getAllByText('$25.50').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Add ticket' }))
    expect(screen.getByText('$51.00')).toBeInTheDocument()
  })

  it('submits an authenticated booking and updates the live seat count', async () => {
    localStorage.setItem('drop_access_token', 'test-token')
    localStorage.setItem('drop_user_name', 'testuser')
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/events') && (!init || init.method !== 'POST')) {
        return jsonResponse(200, [event])
      }
      if (url.endsWith(`/events/${event.id}/bookings`) && init?.method === 'POST') {
        expect(init.headers).toMatchObject({ Authorization: 'Bearer test-token' })
        expect(JSON.parse(String(init.body))).toEqual({ tickets: 2 })
        return jsonResponse(201, {
          id: 7,
          user_id: 3,
          event_id: event.id,
          tickets: 2,
          total_price: '51.00',
        })
      }
      return jsonResponse(404, { error: { code: 'not_found', message: 'Missing' } })
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    await user.click(screen.getByRole('button', { name: /get tickets/i }))
    await user.click(screen.getByRole('button', { name: 'Add ticket' }))
    await user.click(screen.getByRole('button', { name: /reserve tickets/i }))

    await waitFor(() => {
      expect(screen.getByText(/2 tickets confirmed/i)).toBeInTheDocument()
    })
    expect(screen.getByText('4 seats left')).toBeInTheDocument()
  })

  it('shows the sign-in prompt for a 401 response', async () => {
    localStorage.setItem('drop_access_token', 'expired-token')
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/events') && init?.method !== 'POST') {
        return jsonResponse(200, [event])
      }
      return jsonResponse(401, { error: { code: 'unauthorized', message: 'Valid bearer authentication is required.' } })
    }))
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    await user.click(screen.getByRole('button', { name: /get tickets/i }))
    await user.click(screen.getByRole('button', { name: /reserve tickets/i }))

    expect(await screen.findByRole('dialog', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('shows a refreshable seat-conflict state for 409 and validation feedback for 422', async () => {
    localStorage.setItem('drop_access_token', 'test-token')
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/events') && init?.method !== 'POST') {
        return jsonResponse(200, [event])
      }
      if (url.includes('/bookings')) {
        return jsonResponse(409, { error: { code: 'insufficient_seats', message: 'Not enough seats are available.' } })
      }
      return jsonResponse(422, { error: { code: 'validation_error', message: 'Request data is invalid.' } })
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    await user.click(screen.getByRole('button', { name: /get tickets/i }))
    await user.click(screen.getByRole('button', { name: /reserve tickets/i }))

    expect(await screen.findByText(/seats were just taken/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Refresh seats' })).toBeInTheDocument()

    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/bookings')) {
        return jsonResponse(422, { error: { code: 'validation_error', message: 'Request data is invalid.' } })
      }
      return jsonResponse(200, [event])
    })
    await user.click(screen.getByRole('button', { name: /reserve tickets/i }))
    expect(await screen.findByText('Request data is invalid.')).toBeInTheDocument()
  })
})
