import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import {
  addSeats,
  createEvent,
  deleteEvent,
  getCurrentUser,
  getEvents,
  updateEvent,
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
  description: 'A live event used by admin tests.',
  starts_at: '2027-02-14T20:30:00Z',
  seats_available: 6,
  ticket_price: '25.50',
}

const adminUser = {
  id: 1,
  email: 'admin@example.com',
  name: 'System Admin',
  role: 'admin' as const,
  created_at: '2027-01-01T00:00:00Z',
}

const regularUser = {
  id: 2,
  email: 'user@example.com',
  name: 'Member User',
  role: 'user' as const,
  created_at: '2027-01-01T00:00:00Z',
}

function statusError(status: number, message: string): Error & { status: number } {
  return Object.assign(new Error(message), { status })
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(getEvents).mockReset().mockResolvedValue([event])
  vi.mocked(getCurrentUser).mockReset().mockResolvedValue(adminUser)
  vi.mocked(createEvent).mockReset()
  vi.mocked(updateEvent).mockReset()
  vi.mocked(addSeats).mockReset()
  vi.mocked(deleteEvent).mockReset()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('admin event management UI', () => {
  it('hides management controls unless signed in as an admin', async () => {
    localStorage.setItem('drop_access_token', 'user-token')
    localStorage.setItem('drop_user_role', 'user')
    vi.mocked(getCurrentUser).mockResolvedValue(regularUser)

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })

    expect(screen.queryByRole('button', { name: /create event/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^edit$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^add seats$/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^delete$/i })).not.toBeInTheDocument()
  })

  it('creates an event and adds it to the event list', async () => {
    localStorage.setItem('drop_access_token', 'admin-token')
    localStorage.setItem('drop_user_role', 'admin')
    const created = {
      ...event,
      id: 43,
      event_code: 'NEW-043',
      title: 'New Admin Drop',
      seats_available: 12,
      ticket_price: '30.00',
    }
    vi.mocked(createEvent).mockResolvedValue(created)
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    const openButtons = await screen.findAllByRole('button', { name: /create event/i })
    await user.click(openButtons[0])

    await user.clear(screen.getByLabelText('Event code'))
    await user.type(screen.getByLabelText('Event code'), ' NEW-043 ')
    await user.clear(screen.getByLabelText('Title'))
    await user.type(screen.getByLabelText('Title'), 'New Admin Drop')
    await user.clear(screen.getByLabelText('Description'))
    await user.type(screen.getByLabelText('Description'), 'Created through the admin form.')
    await user.clear(screen.getByLabelText('Start time'))
    await user.type(screen.getByLabelText('Start time'), '2027-03-01T18:00')
    await user.clear(screen.getByLabelText('Seats'))
    await user.type(screen.getByLabelText('Seats'), '12')
    await user.clear(screen.getByLabelText('Ticket price'))
    await user.type(screen.getByLabelText('Ticket price'), '30.00')

    const createButtons = screen.getAllByRole('button', { name: /create event/i })
    await user.click(createButtons[createButtons.length - 1])

    expect(vi.mocked(createEvent)).toHaveBeenCalledWith({
      event_code: 'NEW-043',
      title: 'New Admin Drop',
      description: 'Created through the admin form.',
      starts_at: '2027-03-01T18:00:00Z',
      seats_available: 12,
      ticket_price: '30.00',
    }, 'admin-token')
    expect(await screen.findByRole('heading', { name: 'New Admin Drop' })).toBeInTheDocument()
  })

  it('shows duplicate and invalid-input admin create errors', async () => {
    localStorage.setItem('drop_access_token', 'admin-token')
    localStorage.setItem('drop_user_role', 'admin')
    vi.mocked(createEvent)
      .mockRejectedValueOnce(statusError(409, 'An event with this code already exists.'))
      .mockRejectedValueOnce(statusError(422, 'Request data is invalid.'))
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    const openButtons = await screen.findAllByRole('button', { name: /create event/i })
    await user.click(openButtons[0])

    await user.type(screen.getByLabelText('Event code'), 'DUP-1')
    await user.type(screen.getByLabelText('Title'), 'Duplicate Test')
    await user.clear(screen.getByLabelText('Start time'))
    await user.type(screen.getByLabelText('Start time'), '2027-03-01T18:00')
    await user.type(screen.getByLabelText('Seats'), '5')
    await user.type(screen.getByLabelText('Ticket price'), '12.50')

    const submitButtons = screen.getAllByRole('button', { name: /create event/i })
    await user.click(submitButtons[submitButtons.length - 1])

    expect(await screen.findByText('An event with this code already exists.')).toBeInTheDocument()

    const retryButtons = screen.getAllByRole('button', { name: /create event/i })
    await user.click(retryButtons[retryButtons.length - 1])
    expect(await screen.findByText('Request data is invalid.')).toBeInTheDocument()
  })

  it('surfaces a clear forbidden response for admin actions', async () => {
    localStorage.setItem('drop_access_token', 'expired-admin-token')
    localStorage.setItem('drop_user_role', 'admin')
    vi.mocked(createEvent).mockRejectedValue(
      statusError(403, 'Administrator access is required.'),
    )
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    const openButtons = await screen.findAllByRole('button', { name: /create event/i })
    await user.click(openButtons[0])

    await user.type(screen.getByLabelText('Event code'), 'FORB-1')
    await user.type(screen.getByLabelText('Title'), 'Forbidden Test')
    await user.clear(screen.getByLabelText('Start time'))
    await user.type(screen.getByLabelText('Start time'), '2027-03-01T18:00')
    await user.type(screen.getByLabelText('Seats'), '5')
    await user.type(screen.getByLabelText('Ticket price'), '12.50')

    const submitButtons = screen.getAllByRole('button', { name: /create event/i })
    await user.click(submitButtons[submitButtons.length - 1])

    expect(await screen.findByText('Administrator access is required.')).toBeInTheDocument()
  })

  it('edits an existing event and shows the updated title', async () => {
    localStorage.setItem('drop_access_token', 'admin-token')
    localStorage.setItem('drop_user_role', 'admin')
    vi.mocked(updateEvent).mockResolvedValue({
      ...event,
      title: 'Updated Red Stage',
      seats_available: 6,
    })
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    await user.click(screen.getByRole('button', { name: /^edit$/i }))

    await user.clear(screen.getByLabelText('Title'))
    await user.type(screen.getByLabelText('Title'), 'Updated Red Stage')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(vi.mocked(updateEvent)).toHaveBeenCalled()
    expect(await screen.findByRole('heading', { name: 'Updated Red Stage' })).toBeInTheDocument()
  })

  it('adds seats and updates the displayed availability', async () => {
    localStorage.setItem('drop_access_token', 'admin-token')
    localStorage.setItem('drop_user_role', 'admin')
    vi.mocked(addSeats).mockResolvedValue({ ...event, seats_available: 9 })
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    const addSeatTriggers = await screen.findAllByRole('button', { name: /^add seats$/i })
    await user.click(addSeatTriggers[0])

    await user.clear(screen.getByLabelText('Seats to add'))
    await user.type(screen.getByLabelText('Seats to add'), '3')

    const addSeatButtons = screen.getAllByRole('button', { name: /^add seats$/i })
    await user.click(addSeatButtons[addSeatButtons.length - 1])

    expect(vi.mocked(addSeats)).toHaveBeenCalledWith(event.id, { seats: 3 }, 'admin-token')
    expect(await screen.findByText('9 seats left')).toBeInTheDocument()
  })

  it('shows 422 feedback for invalid add-seats quantity', async () => {
    localStorage.setItem('drop_access_token', 'admin-token')
    localStorage.setItem('drop_user_role', 'admin')
    vi.mocked(addSeats).mockRejectedValue(statusError(422, 'Request data is invalid.'))
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    const addSeatTriggers = await screen.findAllByRole('button', { name: /^add seats$/i })
    await user.click(addSeatTriggers[0])

    await user.clear(screen.getByLabelText('Seats to add'))
    await user.type(screen.getByLabelText('Seats to add'), '0')

    const addSeatButtons = screen.getAllByRole('button', { name: /^add seats$/i })
    await user.click(addSeatButtons[addSeatButtons.length - 1])

    expect(await screen.findByText('Request data is invalid.')).toBeInTheDocument()
  })

  it('deletes an event and removes it from the UI', async () => {
    localStorage.setItem('drop_access_token', 'admin-token')
    localStorage.setItem('drop_user_role', 'admin')
    vi.mocked(deleteEvent).mockResolvedValue()
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    await user.click(screen.getByRole('button', { name: /^delete$/i }))

    expect(vi.mocked(deleteEvent)).toHaveBeenCalledWith(event.id, 'admin-token')
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Red Stage Test' })).not.toBeInTheDocument()
    })
  })

  it('shows conflict feedback when bookings prevent deletion', async () => {
    localStorage.setItem('drop_access_token', 'admin-token')
    localStorage.setItem('drop_user_role', 'admin')
    vi.mocked(deleteEvent).mockRejectedValue(
      statusError(409, 'An event with bookings cannot be deleted.'),
    )
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { name: 'Red Stage Test' })
    await user.click(screen.getByRole('button', { name: /^delete$/i }))

    expect(await screen.findByText('An event with bookings cannot be deleted.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Red Stage Test' })).toBeInTheDocument()
  })
})