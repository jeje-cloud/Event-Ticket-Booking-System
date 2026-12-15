import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import {
  getEvents,
  getEvent,
  getCurrentUser,
  login,
  register,
  bookTickets,
  getMyBookings,
} from './api/client'

vi.mock('./api/client', () => ({
  getEvents: vi.fn(),
  getEvent: vi.fn(),
  getCurrentUser: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
  bookTickets: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  addSeats: vi.fn(),
  deleteEvent: vi.fn(),
  getMyBookings: vi.fn(),
  cancelBooking: vi.fn(),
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

beforeEach(() => {
  localStorage.clear()
  vi.mocked(getEvents).mockReset().mockResolvedValue([event])
  vi.mocked(getEvent).mockReset().mockResolvedValue(event)
  vi.mocked(getCurrentUser).mockReset().mockResolvedValue({
    id: 3,
    email: 'testuser@example.com',
    name: 'testuser',
    role: 'user',
    created_at: '2027-01-01T00:00:00Z',
  })
  vi.mocked(login).mockReset()
  vi.mocked(register).mockReset()
  vi.mocked(bookTickets).mockReset()
  vi.mocked(getMyBookings).mockReset()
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
    expect(screen.getAllByText('$51.00').length).toBeGreaterThan(0)
  })

  it('submits an authenticated booking and updates the live seat count', async () => {
    localStorage.setItem('drop_access_token', 'test-token')
    localStorage.setItem('drop_user_name', 'testuser')
    vi.mocked(bookTickets).mockResolvedValue({
      id: 7,
      user_id: 3,
      event_id: event.id,
      tickets: 2,
      total_price: '51.00',
    })
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    await user.click(screen.getByRole('button', { name: /get tickets/i }))
    await user.click(screen.getByRole('button', { name: 'Add ticket' }))
    await user.click(screen.getByRole('button', { name: /reserve tickets/i }))

    await waitFor(() => {
      expect(screen.getByText(/2 tickets confirmed/i)).toBeInTheDocument()
    })
    expect(vi.mocked(bookTickets)).toHaveBeenCalledWith(event.id, { tickets: 2 }, 'test-token')
    expect(screen.getByText('4 seats left')).toBeInTheDocument()
  })

  it('shows the sign-in prompt for a 401 response', async () => {
    localStorage.setItem('drop_access_token', 'expired-token')
    vi.mocked(bookTickets).mockRejectedValue(
      Object.assign(new Error('Valid bearer authentication is required.'), { status: 401 }),
    )
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    await user.click(screen.getByRole('button', { name: /get tickets/i }))
    await user.click(screen.getByRole('button', { name: /reserve tickets/i }))

    expect(await screen.findByRole('dialog', { name: 'Sign in' })).toBeInTheDocument()
  })

  it('shows a refreshable seat-conflict state for 409 and validation feedback for 422', async () => {
    localStorage.setItem('drop_access_token', 'test-token')
    vi.mocked(bookTickets).mockRejectedValueOnce(
      Object.assign(new Error('Those seats were just taken.'), { status: 409 }),
    )
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    await user.click(screen.getByRole('button', { name: /get tickets/i }))
    await user.click(screen.getByRole('button', { name: /reserve tickets/i }))

    expect(await screen.findByText(/seats were just taken/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Refresh seats' })).toBeInTheDocument()

    vi.mocked(bookTickets).mockRejectedValueOnce(
      Object.assign(new Error('Request data is invalid.'), { status: 422 }),
    )
    await user.click(screen.getByRole('button', { name: /reserve tickets/i }))
    expect(await screen.findByText('Request data is invalid.')).toBeInTheDocument()
  })
})