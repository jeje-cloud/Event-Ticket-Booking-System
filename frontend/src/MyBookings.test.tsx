import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { getEvents, getEvent, getMyBookings, getCurrentUser, bookTickets, cancelBooking } from './api/client'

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
  description: 'A live event used by booking tests.',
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
    email: 'user@example.com',
    name: 'Test User',
    role: 'user',
    created_at: '2027-01-01T00:00:00Z',
  })
  vi.mocked(bookTickets).mockReset()
  vi.mocked(getMyBookings).mockReset()
  vi.mocked(cancelBooking).mockReset()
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

    expect((await screen.findAllByRole('heading', { name: 'Red Stage Test' })).length).toBeGreaterThan(0)
    expect(screen.getAllByText('RED-042').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/2 tickets/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText('$51.00').length).toBeGreaterThan(0)
  })

  it('renders an empty bookings state', async () => {
    localStorage.setItem('drop_access_token', 'test-token')
    vi.mocked(getMyBookings).mockResolvedValue([])

    render(<App />)

    await userEvent.setup().click(screen.getByRole('button', { name: /my bookings/i }))

    expect(await screen.findByRole('heading', { name: /no bookings yet/i })).toBeInTheDocument()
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
    expect(await screen.findByRole('heading', { name: /no bookings yet/i })).toBeInTheDocument()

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
      expect(screen.getAllByText(/1 ticket/i).length).toBeGreaterThan(0)
      expect(screen.getAllByText('$25.50').length).toBeGreaterThan(0)
    })
  })

  it('renders a newly created 201 booking after refreshing My Bookings', async () => {
    localStorage.setItem('drop_access_token', 'test-token')
    vi.mocked(bookTickets).mockResolvedValue({
      id: 9,
      user_id: 3,
      event_id: event.id,
      tickets: 2,
      total_price: '51.00',
    })

    const refreshedBooking = {
      id: 9,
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
    }
    vi.mocked(getMyBookings).mockResolvedValue([refreshedBooking])

    const user = userEvent.setup()
    render(<App />)

    await screen.findByRole('heading', { name: 'Red Stage Test' })
    await user.click(screen.getByRole('button', { name: /get tickets/i }))
    await user.click(screen.getByRole('button', { name: 'Add ticket' }))
    await user.click(screen.getByRole('button', { name: /reserve tickets/i }))

    await user.click(screen.getByRole('button', { name: /my bookings/i }))

    expect((await screen.findAllByRole('heading', { name: 'Red Stage Test' })).length).toBeGreaterThan(0)
    expect(screen.getAllByText('RED-042').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/2 tickets/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText('$51.00').length).toBeGreaterThan(0)
  })

  it('shows Cancel only on cancellable bookings and refreshes after cancellation', async () => {
    localStorage.setItem('drop_access_token', 'user-token')
    vi.mocked(getMyBookings)
      .mockResolvedValueOnce([
        {
          id: 10,
          user_id: 3,
          event_id: 42,
          tickets: 2,
          total_price: '51.00',
          status: 'confirmed',
          can_cancel: true,
          event: {
            id: 42,
            event_code: 'RED-042',
            title: 'Red Stage Test',
            starts_at: '2027-02-14T20:30:00Z',
          },
        },
        {
          id: 11,
          user_id: 3,
          event_id: 43,
          tickets: 1,
          total_price: '20.00',
          status: 'cancelled',
          can_cancel: false,
          event: {
            id: 43,
            event_code: 'OLD-043',
            title: 'Already Cancelled Drop',
            starts_at: '2027-03-01T18:00:00Z',
          },
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 10,
          user_id: 3,
          event_id: 42,
          tickets: 2,
          total_price: '51.00',
          status: 'cancelled',
          can_cancel: false,
          event: {
            id: 42,
            event_code: 'RED-042',
            title: 'Red Stage Test',
            starts_at: '2027-02-14T20:30:00Z',
          },
        },
        {
          id: 11,
          user_id: 3,
          event_id: 43,
          tickets: 1,
          total_price: '20.00',
          status: 'cancelled',
          can_cancel: false,
          event: {
            id: 43,
            event_code: 'OLD-043',
            title: 'Already Cancelled Drop',
            starts_at: '2027-03-01T18:00:00Z',
          },
        },
      ])
    vi.mocked(cancelBooking).mockResolvedValue({
      id: 10,
      user_id: 3,
      event_id: 42,
      tickets: 2,
      total_price: '51.00',
      status: 'cancelled',
    })

    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: /my bookings/i }))

    const cancelButtons = await screen.findAllByRole('button', { name: /^cancel$/i })
    expect(cancelButtons).toHaveLength(1)

    await user.click(cancelButtons[0])

    expect(vi.mocked(cancelBooking)).toHaveBeenCalledWith(10, 'user-token')
    expect(screen.queryByRole('button', { name: /^cancel$/i })).not.toBeInTheDocument()
  })
})