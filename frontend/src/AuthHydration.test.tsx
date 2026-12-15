import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { getEvents, login, getCurrentUser } from './api/client'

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
  event_code: 'AUTH-42',
  title: 'Auth Test Drop',
  description: 'Auth hydration test.',
  starts_at: '2027-02-14T20:30:00Z',
  seats_available: 6,
  ticket_price: '25.50',
}

const admin = {
  id: 1,
  email: 'admin@example.com',
  name: 'System Admin',
  role: 'admin' as const,
  created_at: '2027-01-01T00:00:00Z',
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(getEvents).mockReset().mockResolvedValue([event])
  vi.mocked(getCurrentUser).mockReset()
  vi.mocked(login).mockReset()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('authentication hydration', () => {
  it('refreshes an existing token role and name on initial load', async () => {
    localStorage.setItem('drop_access_token', 'stale-token')
    localStorage.setItem('drop_user_role', 'user')
    localStorage.setItem('drop_user_name', 'Stale Name')
    vi.mocked(getCurrentUser).mockResolvedValue(admin)

    render(<App />)

    expect(await screen.findByText('System Admin')).toBeInTheDocument()
    expect(localStorage.getItem('drop_user_role')).toBe('admin')
    expect(localStorage.getItem('drop_user_name')).toBe('System Admin')
    expect((await screen.findAllByRole('button', { name: /create event/i })).length).toBeGreaterThan(0)
  })

  it('fetches /auth/me after login and enables admin controls', async () => {
    vi.mocked(login).mockResolvedValue({ access_token: 'admin-token', token_type: 'bearer' })
    vi.mocked(getCurrentUser).mockResolvedValue(admin)
    const user = userEvent.setup()

    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Sign in' }))

    const dialog = screen.getByRole('dialog', { name: /sign in/i })
    await user.type(within(dialog).getByPlaceholderText('you@example.com'), 'admin@example.com')
    await user.type(within(dialog).getByPlaceholderText('••••••••'), 'AdminPassword123!')
    await user.click(within(dialog).getByRole('button', { name: /sign in/i }))

    expect(await screen.findByText('System Admin')).toBeInTheDocument()
    expect(vi.mocked(getCurrentUser)).toHaveBeenCalledWith('admin-token')
    expect(localStorage.getItem('drop_access_token')).toBe('admin-token')
    expect(localStorage.getItem('drop_user_role')).toBe('admin')
    expect(localStorage.getItem('drop_user_name')).toBe('System Admin')
    expect((await screen.findAllByRole('button', { name: /create event/i })).length).toBeGreaterThan(0)
  })
})