import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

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
  description: 'A live event used by validation tests.',
  starts_at: '2027-02-14T20:30:00Z',
  seats_available: 6,
  ticket_price: '25.50',
}

beforeEach(async () => {
  localStorage.clear()
  const client = await import('./api/client')
  vi.mocked(client.getEvents).mockReset().mockResolvedValue([event])
  vi.mocked(client.getCurrentUser).mockReset().mockResolvedValue({
    id: 1,
    email: 'admin@example.com',
    name: 'System Admin',
    role: 'admin',
    created_at: '2027-01-01T00:00:00Z',
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('form requirement hints', () => {
  it('shows login and registration constraints', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(await screen.findByRole('button', { name: 'Sign in' }))
    expect(screen.getByText(/email and password are required/i)).toBeInTheDocument()
    expect(screen.getByText(/password must be 1–128 characters/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /create an account/i }))
    expect(screen.getByText(/valid email required/i)).toBeInTheDocument()
    expect(screen.getByText(/name is required, 1–120 characters/i)).toBeInTheDocument()
    expect(screen.getByText(/password must be 8–128 characters/i)).toBeInTheDocument()
  })

  it('shows create-event constraints and add-seats constraints for admins', async () => {
    localStorage.setItem('drop_access_token', 'admin-token')
    localStorage.setItem('drop_user_role', 'admin')
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })

    const createButtons = await screen.findAllByRole('button', { name: /create event/i })
    await user.click(createButtons[0])
    expect(screen.getByText(/event code: 1–32 characters, trimmed and uppercased/i)).toBeInTheDocument()
    expect(screen.getByText(/title: 1–200 characters/i)).toBeInTheDocument()
    expect(screen.getByText(/future, timezone-aware UTC/i)).toBeInTheDocument()
    expect(screen.getByText(/seats_available: 0 or greater/i)).toBeInTheDocument()
    expect(screen.getByText(/ticket_price: non-negative NUMERIC\(10,2\) decimal/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Close' }))
    const addSeatButtons = await screen.findAllByRole('button', { name: /^add seats$/i })
    await user.click(addSeatButtons[0])
    expect(screen.getByText(/seats must be a positive integer greater than 0/i)).toBeInTheDocument()
  })

  it('shows positive-ticket and seat-limit hints in the booking drawer', async () => {
    const user = userEvent.setup()
    render(<App />)

    await screen.findByRole('heading', { name: 'Red Stage Test' })
    await user.click(screen.getByRole('button', { name: /get tickets/i }))

    expect(screen.getByText(/tickets must be a positive integer/i)).toBeInTheDocument()
    expect(screen.getByText(/cannot exceed 6 available seats/i)).toBeInTheDocument()
  })
})