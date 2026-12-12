import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { getMyBookings } from './api/client'

vi.mock('./api/client', () => ({
  getEvents: vi.fn(),
  getEvent: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
  bookTickets: vi.fn(),
  createEvent: vi.fn(),
  updateEvent: vi.fn(),
  addSeats: vi.fn(),
  deleteEvent: vi.fn(),
  getMyBookings: vi.fn(),
}))

const event = {
  id: 42,
  event_code: 'RED-042',
  title: 'Red Stage Test',
  description: 'A live event used by booking tests.',
  starts_at: '2027-02-14T20:30:00Z',
  seats_available: 6,
  ticket_price: '25.50',
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('My Bookings view', () => {
  it('shows an unauthenticated sign-in state', async () => {
    vi.mocked(getMyBookings).mockRejectedValue(
      Object.assign(new Error('Valid bearer authentication is required.'), { status: 401 }),
    )

    render(<App />)

    await userEvent.setup().click(screen.getByRole('button', { name: /my bookings/i }))

    expect(await screen.findByText(/sign in to view your bookings/i)).toBeInTheDocument()
  })

  it('renders populated booking cards with event and total details', async () => {
    localStorage.setItem('drop_access_token', 'test-token')
    vi.mocked(getMyBookings).mockResolvedValue([
      {
        id: 7,
        user_id: 3,
        event_id: event.id,
        tickets: 2,
        total_price: '51.00',
        event: {
          id: event.id,
          event_code: event.event_code,
          title: event.title,
          starts_at: event.starts_at,
        },
      },
    ])

    render(<App />)

    await userEvent.setup().click(screen.getByRole('button', { name: /my bookings/i }))

    expect(await screen.findByRole('heading', { name: 'Red Stage Test' })).toBeInTheDocument()
    expect(screen.getByText('RED-042')).toBeInTheDocument()
    expect(screen.getByText(/2 tickets/i)).toBeInTheDocument()
    expect(screen.getByText('$51.00')).toBeInTheDocument()
  })

  it('renders an empty bookings state', async () => {
    localStorage.setItem('drop_access_token', 'test-token')
    vi.mocked(getMyBookings).mockResolvedValue([])

    render(<App />)

    await userEvent.setup().click(screen.getByRole('button', { name: /my bookings/i }))

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument()
  })

  it('refreshes My Bookings after a successful new booking', async () => {
    localStorage.setItem('drop_access_token', 'test-token')
    vi.mocked(getMyBookings)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 8,
          user_id: 3,
          event_id: event.id,
          tickets: 1,
          total_price: '25.50',
          event: {
            id: event.id,
            event_code: event.event_code,
            title: event.title,
            starts_at: event.starts_at,
          },
        },
      ])

    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /my bookings/i }))
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /close/i }))

    vi.mocked(getMyBookings).mockResolvedValue([
      {
        id: 8,
        user_id: 3,
        event_id: event.id,
        tickets: 1,
        total_price: '25.50',
        event: {
          id: event.id,
          event_code: event.event_code,
          title: event.title,
          starts_at: event.starts_at,
        },
      },
    ])

    await user.click(screen.getByRole('button', { name: /my bookings/i }))
    await waitFor(() => {
      expect(screen.getByText(/1 ticket/i)).toBeInTheDocument()
      expect(screen.getByText('$25.50')).toBeInTheDocument()
    })
  })
})
