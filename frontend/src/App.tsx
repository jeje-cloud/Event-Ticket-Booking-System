import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import {
	addSeats,
	bookTickets,
	cancelBooking,
	createEvent,
	deleteEvent,
	getEvent,
	getEvents,
	getMyBookings,
	getCurrentUser,
	login,
	register,
	updateEvent,
} from './api/client'
import type { EventItem, MyBooking } from './types/api'
import './drop.css'
import { clearSession, getStoredRole, getStoredToken, getStoredUserName, storeCurrentUser, storeSession } from './utils/auth'
import { getApiMessage, getApiStatus } from './utils/api'
import { formatCents, priceCents } from './utils/money'

const fallbackEvents: EventItem[] = [
	{
		id: 1,
		event_code: 'NOVA-001',
		title: 'Neon Current',
		description: 'A late-night audiovisual set in a room built for pure momentum.',
		starts_at: '2026-12-18T20:00:00Z',
		seats_available: 36,
		ticket_price: '48.00',
	},
	{
		id: 2,
		event_code: 'FORM-024',
		title: 'Future Forms',
		description: 'Designers, artists and founders explore the systems shaping tomorrow.',
		starts_at: '2026-12-20T17:30:00Z',
		seats_available: 8,
		ticket_price: '32.50',
	},
	{
		id: 3,
		event_code: 'ALT-092',
		title: 'Afterlight Sessions',
		description: 'An intimate live session with emerging sound and ambient light.',
		starts_at: '2026-12-27T19:00:00Z',
		seats_available: 0,
		ticket_price: '24.00',
	},
	{
		id: 4,
		event_code: 'KIN-118',
		title: 'Kinship Summit',
		description: 'One-day talks on community, craft and building things that last.',
		starts_at: '2027-01-08T09:30:00Z',
		seats_available: 124,
		ticket_price: '65.00',
	},
	{
		id: 5,
		event_code: 'SYN-033',
		title: 'Synthetic Bloom',
		description: 'Generative art, spatial audio and a live installation beneath the glass.',
		starts_at: '2027-01-16T21:00:00Z',
		seats_available: 19,
		ticket_price: '41.00',
	},
	{
		id: 6,
		event_code: 'DUSK-071',
		title: 'Dusk Assembly',
		description: 'A compact evening of conversations, short films and rooftop drinks.',
		starts_at: '2027-01-23T18:15:00Z',
		seats_available: 72,
		ticket_price: '28.00',
	},
]

function SearchIcon() {
	return (
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<circle cx="11" cy="11" r="6.5" />
			<path d="m16 16 4 4" />
		</svg>
	)
}

function TicketIcon() {
	return (
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V9a3 3 0 0 0 0 6v1.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V15a3 3 0 0 0 0-6Z" />
			<path d="M8 9v6M16 9v6" />
		</svg>
	)
}

function CloseIcon() {
	return (
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M6 6l12 12M18 6 6 18" />
		</svg>
	)
}

function seatStatus(seats: number) {
	if (seats === 0) return { label: 'Sold out', className: 'sold-out' }
	if (seats <= 10) return { label: 'Selling fast', className: 'selling-fast' }
	return { label: 'Available', className: 'available' }
}

function formatDate(value: string) {
	const date = new Date(value)
	return new Intl.DateTimeFormat('en-US', {
		weekday: 'short',
		month: 'short',
		day: 'numeric',
		year: 'numeric',
		hour: 'numeric',
		minute: '2-digit',
		timeZone: 'UTC',
		timeZoneName: 'short',
	}).format(date)
}

function canCancelBooking(booking: MyBooking): boolean {
	if (typeof booking.can_cancel === 'boolean') return booking.can_cancel
	if (booking.status === 'cancelled') return false
	const startsAtMs = new Date(booking.event.starts_at).getTime()
	return !Number.isNaN(startsAtMs) && startsAtMs > Date.now()
}

function App() {
	const [events, setEvents] = useState<EventItem[]>(fallbackEvents)
	const [query, setQuery] = useState('')
	const [filter, setFilter] = useState<'all' | 'available' | 'selling' | 'sold'>('all')
	const [selected, setSelected] = useState<EventItem | null>(null)
	const [tickets, setTickets] = useState(1)
	const [drawerStatus, setDrawerStatus] = useState<'idle' | 'loading' | 'success' | 'conflict' | 'unauthenticated' | 'validation' | 'error'>('idle')
	const [message, setMessage] = useState('')
	const [token, setToken] = useState(() => getStoredToken())
	const [userName, setUserName] = useState(() => getStoredUserName())
	const [role, setRole] = useState<'user' | 'admin' | null>(() => getStoredToken() ? null : getStoredRole())
	const [authOpen, setAuthOpen] = useState(false)
	const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
	const [authError, setAuthError] = useState('')
	const [adminMode, setAdminMode] = useState<'create' | 'edit' | 'add-seats' | null>(null)
	const [adminEvent, setAdminEvent] = useState<EventItem | null>(null)
	const [adminError, setAdminError] = useState('')
	const [adminBusy, setAdminBusy] = useState(false)
	const [myBookingsOpen, setMyBookingsOpen] = useState(false)
	const [myBookings, setMyBookings] = useState<MyBooking[]>([])
	const [myBookingsLoading, setMyBookingsLoading] = useState(false)
	const [myBookingsError, setMyBookingsError] = useState('')
	const [cancellingBookingId, setCancellingBookingId] = useState<number | null>(null)

	useEffect(() => {
		Promise.resolve(getEvents())
			.then((items) => {
				if (Array.isArray(items)) setEvents(items)
			})
			.catch(() => {
				// The fallback data keeps the showcase usable while the API is offline.
			})
	}, [])

	useEffect(() => {
		if (!token) return
		let cancelled = false
		Promise.resolve(getCurrentUser(token))
			.then((me) => {
				if (cancelled) return
				const resolvedRole = me.role === 'admin' ? 'admin' : 'user'
				const resolvedName = me.name || userName
				storeCurrentUser(token, resolvedName, resolvedRole)
				setUserName(resolvedName)
				setRole(resolvedRole)
			})
			.catch(() => {
				// Keep existing state if /auth/me is unavailable.
			})
		return () => {
			cancelled = true
		}
	}, [token])

	const filteredEvents = useMemo(() => {
		const normalized = query.trim().toLowerCase()
		return events.filter((event) => {
			const matchesQuery = !normalized || [event.event_code, event.title, event.description]
				.filter(Boolean)
				.some((value) => value?.toLowerCase().includes(normalized))
			const matchesFilter =
				filter === 'all' ||
				(filter === 'available' && event.seats_available > 10) ||
				(filter === 'selling' && event.seats_available > 0 && event.seats_available <= 10) ||
				(filter === 'sold' && event.seats_available === 0)
			return matchesQuery && matchesFilter
		})
	}, [events, filter, query])

	function openDrawer(event: EventItem) {
		setSelected(event)
		setTickets(1)
		setDrawerStatus('idle')
		setMessage('')
	}

	function closeDrawer() {
		setSelected(null)
		setDrawerStatus('idle')
		setMessage('')
	}

	async function refreshEvent() {
		if (!selected) return
		setDrawerStatus('loading')
		setMessage('Checking live inventory…')
		try {
			const updated = await getEvent(selected.id)
			setSelected(updated)
			setEvents((current) => current.map((event) => event.id === updated.id ? updated : event))
			setTickets((current) => Math.min(Math.max(current, 1), Math.max(updated.seats_available, 1)))
			setDrawerStatus('idle')
			setMessage('Availability refreshed')
		} catch (error) {
			const status = getApiStatus(error)
			setDrawerStatus(status === 401 ? 'unauthenticated' : 'error')
			setMessage(getApiMessage(error, 'Could not refresh availability'))
		}
	}

	async function handleBooking() {
		if (!selected) return
		if (!token) {
			setDrawerStatus('unauthenticated')
			setMessage('Sign in to reserve tickets.')
			setAuthOpen(true)
			return
		}
		if (tickets < 1) {
			setDrawerStatus('validation')
			setMessage('Choose at least one ticket.')
			return
		}
		if (tickets > selected.seats_available) {
			setDrawerStatus('validation')
			setMessage(`Only ${selected.seats_available} ticket${selected.seats_available === 1 ? '' : 's'} remain.`)
			return
		}

		setDrawerStatus('loading')
		setMessage('Locking seats…')
		try {
			const booking = await bookTickets(selected.id, { tickets }, token)
			const remaining = Math.max(selected.seats_available - tickets, 0)
			const updated = { ...selected, seats_available: remaining }
			setSelected(updated)
			setEvents((current) => current.map((event) => event.id === updated.id ? updated : event))
			setDrawerStatus('success')
			setMessage(`${booking.tickets} ticket${booking.tickets === 1 ? '' : 's'} confirmed · ${formatCents(priceCents(booking.total_price))}`)
			await refreshMyBookings()
		} catch (error) {
			const status = getApiStatus(error)
			if (status === 401) {
				clearSession()
				setToken('')
				setUserName('')
				setDrawerStatus('unauthenticated')
				setMessage('Your session expired. Sign in again.')
				setAuthOpen(true)
			} else if (status === 409) {
				setDrawerStatus('conflict')
				setMessage('Those seats were just taken. Refresh to see what remains.')
			} else if (status === 422) {
				setDrawerStatus('validation')
				setMessage(getApiMessage(error, 'Check the ticket quantity.'))
			} else {
				setDrawerStatus('error')
				setMessage(getApiMessage(error, 'Booking could not be completed.'))
			}
		}
	}

	async function handleSignIn(event: FormEvent<HTMLFormElement>) {
		event.preventDefault()
		setAuthError('')
		const form = new FormData(event.currentTarget)
		const email = String(form.get('email') ?? '').trim()
		const password = String(form.get('password') ?? '')
		const name = String(form.get('name') ?? '').trim()

		if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
			setAuthError('Valid email is required.')
			return
		}
		const passwordMin = authMode === 'register' ? 8 : 1
		if (password.length < passwordMin || password.length > 128) {
			setAuthError(`Password must be ${passwordMin}–128 characters.`)
			return
		}
		if (authMode === 'register' && (name.length < 1 || name.length > 120)) {
			setAuthError('Name is required, 1–120 characters.')
			return
		}

		try {
			if (authMode === 'register') {
				await register({ email, password, name })
			}
			const result = await login({ email, password })
			let resolvedName = storeSession(result.access_token, email, 'user')
			let resolvedRole: 'user' | 'admin' = 'user'
			try {
				const me = await getCurrentUser(result.access_token)
				resolvedName = me.name || resolvedName
				resolvedRole = me.role === 'admin' ? 'admin' : 'user'
				storeCurrentUser(result.access_token, resolvedName, resolvedRole)
			} catch {
				// Fallback to session defaults if /auth/me fails.
			}
			setToken(result.access_token)
			setUserName(resolvedName)
			setRole(resolvedRole)
			setAuthOpen(false)
		} catch (error) {
			setAuthError(error instanceof Error ? error.message : 'Authentication failed')
		}
	}

	function signOut() {
		clearSession()
		setToken('')
		setUserName('')
		setRole(null)
	}

	function openAdmin(mode: 'create' | 'edit' | 'add-seats', event: EventItem | null = null) {
		setAdminMode(mode)
		setAdminEvent(event)
		setAdminError('')
	}

	function closeAdmin() {
		setAdminMode(null)
		setAdminEvent(null)
		setAdminError('')
		setAdminBusy(false)
	}

	function adminErrorMessage(error: unknown, fallback: string) {
		const status = getApiStatus(error)
		if (status === 403) return 'Administrator access is required.'
		if (status === 404) return 'Event was not found.'
		if (status === 409) return getApiMessage(error, 'The event conflicts with existing data.')
		if (status === 422) return getApiMessage(error, 'Request data is invalid.')
		return getApiMessage(error, fallback)
	}

	async function handleAdminSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault()
		if (!token) {
			setAdminError('Sign in as an administrator.')
			return
		}

		const form = new FormData(event.currentTarget)
		setAdminError('')
		if (adminMode === 'add-seats') {
			const seats = Number(form.get('seats') ?? 0)
			if (!Number.isInteger(seats) || seats <= 0) {
				setAdminError('Request data is invalid.')
				return
			}
		} else {
			const eventCode = String(form.get('event_code') ?? '').trim()
			const title = String(form.get('title') ?? '').trim()
			const seatsAvailable = Number(form.get('seats_available') ?? -1)
			const ticketPrice = String(form.get('ticket_price') ?? '').trim()
			const startsAt = String(form.get('starts_at') ?? '')
			if (eventCode.length < 1 || eventCode.length > 32) {
				setAdminError('Event code must be 1–32 characters.')
				return
			}
			if (title.length < 1 || title.length > 200) {
				setAdminError('Title must be 1–200 characters.')
				return
			}
			if (!Number.isInteger(seatsAvailable) || seatsAvailable < 0) {
				setAdminError('Seats available must be a non-negative integer.')
				return
			}
			if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(ticketPrice) || Number(ticketPrice) < 0) {
				setAdminError('Ticket price must be a non-negative NUMERIC(10,2) decimal.')
				return
			}
			if (!startsAt) {
				setAdminError('A timezone-aware future start time is required.')
				return
			}
			if (adminMode === 'create') {
				const date = new Date(`${startsAt}:00Z`)
				if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
					setAdminError('Start time must be future and timezone-aware UTC.')
					return
				}
			}
		}
		setAdminBusy(true)

		try {
			if (adminMode === 'create') {
				const startsAt = String(form.get('starts_at') ?? '')
				const created = await createEvent({
					event_code: String(form.get('event_code') ?? '').trim().toUpperCase(),
					title: String(form.get('title') ?? '').trim(),
					description: String(form.get('description') ?? '').trim() || null,
					starts_at: startsAt.endsWith('Z') || startsAt.includes('+') ? new Date(startsAt).toISOString() : `${startsAt}:00Z`,
					seats_available: Number(form.get('seats_available') ?? 0),
					ticket_price: String(form.get('ticket_price') ?? ''),
				}, token)
				setEvents((current) => [created, ...current])
				closeAdmin()
			} else if (adminMode === 'edit' && adminEvent) {
				const startsAt = String(form.get('starts_at') ?? adminEvent.starts_at)
				const updated = await updateEvent(adminEvent.id, {
					event_code: String(form.get('event_code') ?? adminEvent.event_code).trim().toUpperCase(),
					title: String(form.get('title') ?? adminEvent.title).trim(),
					description: String(form.get('description') ?? adminEvent.description ?? '').trim() || null,
					starts_at: startsAt.endsWith('Z') || startsAt.includes('+') ? new Date(startsAt).toISOString() : `${startsAt}:00Z`,
					seats_available: adminEvent.seats_available,
					ticket_price: String(form.get('ticket_price') ?? adminEvent.ticket_price),
				}, token)
				setEvents((current) => current.map((event) => event.id === updated.id ? updated : event))
				setSelected((current) => current?.id === updated.id ? updated : current)
				closeAdmin()
			} else if (adminMode === 'add-seats' && adminEvent) {
				const seats = Number(form.get('seats') ?? 0)
				const updated = await addSeats(adminEvent.id, { seats }, token)
				setEvents((current) => current.map((event) => event.id === updated.id ? updated : event))
				setSelected((current) => current?.id === updated.id ? updated : current)
				closeAdmin()
			}
		} catch (error) {
			setAdminError(adminErrorMessage(error, 'The event operation could not be completed.'))
		} finally {
			setAdminBusy(false)
		}
	}

	async function handleDeleteEvent(event: EventItem) {
		if (!token) return
		setAdminError('')
		try {
			await deleteEvent(event.id, token)
			setEvents((current) => current.filter((item) => item.id !== event.id))
			setSelected((current) => current?.id === event.id ? null : current)
		} catch (error) {
			setAdminError(adminErrorMessage(error, 'The event could not be deleted.'))
		}
	}

	async function openMyBookings() {
		setMyBookingsOpen(true)
		setMyBookingsError('')
		if (!token) {
			setMyBookings([])
			setMyBookingsError('Sign in to view your bookings.')
			return
		}

		setMyBookingsLoading(true)
		try {
			const bookings = await getMyBookings(token)
			setMyBookings(Array.isArray(bookings) ? bookings : [])
		} catch (error) {
			if (getApiStatus(error) === 401) {
				clearSession()
				setToken('')
				setUserName('')
				setRole(null)
				setMyBookingsError('Sign in to view your bookings.')
			} else {
				setMyBookingsError(getApiMessage(error, 'Bookings could not be loaded.'))
			}
			setMyBookings([])
		} finally {
			setMyBookingsLoading(false)
		}
	}

	async function refreshMyBookings() {
		if (!token) return
		try {
			const bookings = await getMyBookings(token)
			if (Array.isArray(bookings)) {
				setMyBookings(bookings)
				setMyBookingsError('')
			}
		} catch (error) {
			if (getApiStatus(error) === 401) {
				clearSession()
				setToken('')
				setUserName('')
				setRole(null)
				setMyBookingsError('Sign in to view your bookings.')
			} else {
				setMyBookingsError(getApiMessage(error, 'Bookings could not be loaded.'))
			}
		}
	}

	async function handleCancelBooking(booking: MyBooking) {
		if (!token) {
			setMyBookingsError('Sign in to cancel a booking.')
			return
		}
		setMyBookingsError('')
		setCancellingBookingId(booking.id)
		try {
			await cancelBooking(booking.id, token)
			setEvents((current) =>
				current.map((item) =>
					item.id === booking.event_id
						? { ...item, seats_available: item.seats_available + booking.tickets }
						: item,
				),
			)
			setSelected((current) =>
				current?.id === booking.event_id
					? { ...current, seats_available: current.seats_available + booking.tickets }
					: current,
			)
			await refreshMyBookings()
		} catch (error) {
			if (getApiStatus(error) === 401) {
				clearSession()
				setToken('')
				setUserName('')
				setRole(null)
				setMyBookingsError('Sign in to view your bookings.')
			} else {
				setMyBookingsError(getApiMessage(error, 'Booking could not be cancelled.'))
			}
		} finally {
			setCancellingBookingId(null)
		}
	}

	function closeMyBookings() {
		setMyBookingsOpen(false)
		setMyBookingsError('')
	}

	return (
		<div className="app-shell">
			<header className="topbar">
				<div className="topbar-inner">
					<button className="brand" type="button" aria-label="Go to all events" onClick={() => { setFilter('all'); setQuery('') }}>
						<span className="brand-mark"><TicketIcon /></span>
						<span>DROP<span className="brand-dot">.</span></span>
					</button>

					<label className="search-box">
						<SearchIcon />
						<input
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							placeholder="Search drops"
							aria-label="Search events"
						/>
					</label>

					<button className="my-bookings-button" type="button" onClick={openMyBookings}>My bookings</button>
					{token ? (
						<button className="user-pill" type="button" onClick={signOut} title="Sign out">
							<span className="avatar">{userName.slice(0, 2).toUpperCase()}</span>
							<span>{userName}</span>
							<span className="status-dot" />
						</button>
					) : (
						<button className="sign-in" type="button" onClick={() => setAuthOpen(true)}>Sign in</button>
					)}
				</div>
			</header>

			<main>
				<section className="hero-section">
					<div className="hero-copy">
						<div className="eyebrow"><span /> LIVE DROPS</div>
						<h1>Catch the moment.<br /><em>Keep the ticket.</em></h1>
					</div>
					<div className="ticket-stub" aria-hidden="true">
						<div className="stub-top"><span>DROP / 2026</span><span>ENTRY</span></div>
						<div className="stub-code">NOVA</div>
						<div className="stub-bottom"><span>ADMIT ONE</span><span>001</span></div>
					</div>
				</section>

				<section className="catalog">
					<div className="catalog-heading">
						<div>
							<p className="section-kicker">Now on sale</p>
							<h2>Upcoming drops</h2>
							{role === 'admin' && (
								<button type="button" onClick={() => openAdmin('create')}>Create event</button>
							)}
						</div>
						<div className="filter-row" aria-label="Filter events">
							{([
								['all', 'All'],
								['available', 'Available'],
								['selling', 'Selling fast'],
								['sold', 'Sold out'],
							] as const).map(([value, label]) => (
								<button
									key={value}
									type="button"
									className={filter === value ? 'active' : ''}
									onClick={() => setFilter(value)}
								>
									{label}
								</button>
							))}
						</div>
						{role === 'admin' && !adminMode && (
							<button type="button" className="create-event-button" onClick={() => openAdmin('create')}>
								Create event
							</button>
						)}
					</div>

					<div className="event-grid">
						{filteredEvents.map((event, index) => {
							const statusInfo = seatStatus(event.seats_available)
							return (
								<article className="event-card" key={event.id} style={{ '--delay': `${index * 55}ms` } as CSSProperties}>
									<div className="card-top">
										<span className="event-code">{event.event_code}</span>
										<span className={`seat-badge ${statusInfo.className}`}>
											<i /> {statusInfo.label}
										</span>
									</div>
									<div className="card-date">
										<span>{new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(new Date(event.starts_at)).toUpperCase()}</span>
										<strong>{new Intl.DateTimeFormat('en-US', { day: '2-digit', timeZone: 'UTC' }).format(new Date(event.starts_at))}</strong>
									</div>
									<h3>{event.title}</h3>
									<p className="event-description">{event.description}</p>
									<div className="card-meta">
										<time dateTime={event.starts_at}>{formatDate(event.starts_at)}</time>
										<span>{event.seats_available} seats left</span>
									</div>
									<div className="card-footer">
										<div>
											<span>From</span>
											<strong>{formatCents(priceCents(event.ticket_price))}</strong>
										</div>
										{role === 'admin' && (
											<button type="button" onClick={() => openAdmin('add-seats', event)}>Add seats</button>
										)}
										<button
											type="button"
											onClick={() => openDrawer(event)}
											disabled={event.seats_available === 0}
										>
											{event.seats_available === 0 ? 'Sold out' : 'Get tickets'}
											{event.seats_available !== 0 && <span>↗</span>}
										</button>
									</div>
									{role === 'admin' && !adminMode && (
										<div className="admin-card-actions">
											<button type="button" onClick={() => openAdmin('edit', event)}>Edit</button>
											<button type="button" onClick={() => openAdmin('add-seats', event)}>Add seats</button>
											<button type="button" className="danger" onClick={() => void handleDeleteEvent(event)}>Delete</button>
										</div>
									)}
								</article>
							)
						})}
					</div>

					{filteredEvents.length === 0 && (
						<div className="empty-state">
							<span>NO DROP FOUND</span>
							<h3>Nothing matches that search.</h3>
							<button type="button" onClick={() => { setQuery(''); setFilter('all') }}>Clear filters</button>
						</div>
					)}
				</section>

				{adminError && !adminMode && <div className="admin-error" role="alert">{adminError}</div>}
			</main>

			{selected && (
				<div className="drawer-layer" role="presentation">
					<button className="drawer-backdrop" type="button" aria-label="Close booking panel" onClick={closeDrawer} />
					<aside className="booking-drawer" aria-label="Booking panel">
						<div className="drawer-header">
							<div>
								<span className="drawer-kicker">Secure checkout</span>
								<h2>{selected.title}</h2>
							</div>
							<button className="icon-button" type="button" aria-label="Close" onClick={closeDrawer}><CloseIcon /></button>
						</div>

						<div className="drawer-event-line">
							<span>{selected.event_code}</span>
							<time>{formatDate(selected.starts_at)}</time>
						</div>

						<div className="quantity-panel">
							<div>
								<span className="field-label">Tickets</span>
								<small>{selected.seats_available} available</small>
							</div>
							<div className="stepper">
								<button type="button" aria-label="Remove ticket" onClick={() => setTickets((count) => Math.max(1, count - 1))} disabled={tickets <= 1}>−</button>
								<output aria-live="polite">{tickets}</output>
								<button type="button" aria-label="Add ticket" onClick={() => setTickets((count) => Math.min(selected.seats_available, count + 1))} disabled={tickets >= selected.seats_available}>+</button>
							</div>
						</div>

						<div className="subtotal">
							<span>Subtotal</span>
							<strong>{formatCents(priceCents(selected.ticket_price) * tickets)}</strong>
						</div>

						<div className="booking-hints">
							<small>Tickets must be a positive integer greater than 0.</small>
							<small>Tickets cannot exceed {selected.seats_available} available seats.</small>
						</div>

						{drawerStatus !== 'idle' && (
							<div className={`drawer-message ${drawerStatus}`} role="status">
								{drawerStatus === 'success' && <span className="message-icon">✓</span>}
								{drawerStatus === 'conflict' && <span className="message-icon">!</span>}
								{drawerStatus === 'unauthenticated' && <span className="message-icon">→</span>}
								{drawerStatus === 'validation' && <span className="message-icon">!</span>}
								<p>{message}</p>
								{drawerStatus === 'conflict' && <button type="button" onClick={refreshEvent}>Refresh seats</button>}
							</div>
						)}

						<button
							className="primary-book"
							type="button"
							onClick={handleBooking}
							disabled={drawerStatus === 'loading' || selected.seats_available === 0}
						>
							<span>{selected.seats_available === 0 ? 'Sold out' : drawerStatus === 'loading' ? 'Reserving…' : 'Reserve tickets'}</span>
							{selected.seats_available > 0 && <strong>{formatCents(priceCents(selected.ticket_price) * tickets)}</strong>}
						</button>
					</aside>
				</div>
			)}

			{authOpen && (
				<div className="modal-layer" role="presentation">
					<button className="modal-backdrop" type="button" aria-label="Close sign in" onClick={() => setAuthOpen(false)} />
					<section className="auth-modal" role="dialog" aria-modal="true" aria-label="Sign in">
						<button className="icon-button modal-close" type="button" aria-label="Close" onClick={() => setAuthOpen(false)}><CloseIcon /></button>
						<span className="drawer-kicker">Member access</span>
						<h2>{authMode === 'register' ? 'Join the drop.' : 'Welcome back.'}</h2>
						<p>Sign in to reserve tickets and keep your drops in one place.</p>
						<form onSubmit={handleSignIn}>
							<label>
								<span>Email</span>
								<input name="email" type="email" placeholder="you@example.com" required />
								<small className="field-hint">Valid email required. Email and password are required.</small>
							</label>
							<label>
								<span>Password</span>
								<input name="password" type="password" minLength={authMode === 'register' ? 8 : 1} maxLength={128} placeholder="••••••••" required />
								<small className="field-hint">
									{authMode === 'register' ? 'Password must be 8–128 characters.' : 'Password must be 1–128 characters.'}
								</small>
							</label>
							{authMode === 'register' && (
								<label>
									<span>Full name</span>
									<input name="name" type="text" minLength={1} maxLength={120} placeholder="John Doe" required />
									<small className="field-hint">Name is required, 1–120 characters.</small>
								</label>
							)}
							{authError && <div className="auth-error">{authError}</div>}
							<button type="submit">{authMode === 'register' ? 'Sign up' : 'Sign in'} <span>→</span></button>
						</form>
						<div className="auth-modal-footer">
							{authMode === 'register' ? (
								<p>Already have an account? <button type="button" onClick={() => setAuthMode('login')}>Sign in</button></p>
							) : (
								<p>New here? <button type="button" onClick={() => setAuthMode('register')}>Create an account</button></p>
							)}
						</div>
					</section>
				</div>
			)}

			{adminMode && (
				<div className="modal-layer" role="presentation">
					<button className="modal-backdrop" type="button" aria-label="Close admin panel" onClick={closeAdmin} />
					<section className="admin-modal" role="dialog" aria-modal="true" aria-label="Event management">
						<button className="icon-button modal-close" type="button" aria-label="Close" onClick={closeAdmin}><CloseIcon /></button>
						<span className="drawer-kicker">Event management</span>
						<h2>{adminMode === 'create' ? 'New drop' : adminMode === 'edit' ? 'Edit drop' : 'Add seats'}</h2>
						<form onSubmit={handleAdminSubmit} noValidate>
							{adminMode !== 'add-seats' && (
								<label>
									<span>Event code</span>
									<input name="event_code" aria-label="Event code" defaultValue={adminEvent?.event_code} minLength={1} maxLength={32} required readOnly={adminMode === 'edit'} />
									<small className="field-hint">Event code: 1–32 characters, trimmed and uppercased.</small>
								</label>
							)}
							{adminMode !== 'add-seats' && (
								<label>
									<span>Title</span>
									<input name="title" aria-label="Title" defaultValue={adminEvent?.title} minLength={1} maxLength={200} required />
									<small className="field-hint">Title: 1–200 characters.</small>
								</label>
							)}
							{adminMode !== 'add-seats' && (
								<label>
									<span>Description</span>
									<textarea name="description" aria-label="Description" defaultValue={adminEvent?.description ?? ''} rows={2} />
								</label>
							)}
							{adminMode !== 'add-seats' && (
								<>
									<label>
										<span>Start time</span>
										<input name="starts_at" aria-label="Start time" type="datetime-local" defaultValue={adminEvent ? new Date(adminEvent.starts_at).toISOString().slice(0, 16) : ''} required />
										<small className="field-hint">Starts at: future, timezone-aware UTC date and time.</small>
									</label>
									<label>
										<span>Seats</span>
										<input name="seats_available" aria-label="Seats" type="number" defaultValue={adminEvent?.seats_available} min={0} step={1} required />
										<small className="field-hint">seats_available: 0 or greater.</small>
									</label>
									<label>
										<span>Ticket price</span>
										<input name="ticket_price" aria-label="Ticket price" type="text" defaultValue={adminEvent?.ticket_price} required />
										<small className="field-hint">ticket_price: non-negative NUMERIC(10,2) decimal (for example 25.50).</small>
									</label>
								</>
							)}
							{adminMode === 'add-seats' && (
								<label>
									<span>Seats to add</span>
									<input name="seats" aria-label="Seats to add" type="number" min={1} step={1} required />
									<small className="field-hint">Seats must be a positive integer greater than 0.</small>
								</label>
							)}
							{adminError && <div className="auth-error">{adminError}</div>}
							<div className="modal-buttons">
								<button type="submit" className="primary">{adminMode === 'create' ? 'Create event' : adminMode === 'edit' ? 'Save changes' : 'Add seats'}</button>
								{adminMode !== 'add-seats' && adminEvent && (
									<button type="button" className="danger" onClick={() => handleDeleteEvent(adminEvent)}>Delete drop</button>
								)}
							</div>
						</form>
						{adminBusy && <div className="admin-busy">Processing…</div>}
					</section>
				</div>
			)}

			{myBookingsOpen && (
				<div className="modal-layer" role="presentation">
					<button className="modal-backdrop" type="button" aria-label="Dismiss my bookings" onClick={closeMyBookings} />
					<section className="bookings-modal" role="dialog" aria-modal="true" aria-label="My bookings">
						<button className="icon-button modal-close" type="button" aria-label="Close" onClick={closeMyBookings}><CloseIcon /></button>
						<span className="drawer-kicker">My bookings</span>
						<h2>Your reserved tickets</h2>

						{myBookingsLoading && <div className="loading-spinner" aria-hidden="true" />}

						{myBookingsError && <div className="auth-error">{myBookingsError}</div>}

						{myBookings.length === 0 && !myBookingsLoading && (
							<div className="empty-state">
								<span>NO BOOKINGS YET</span>
								<h3>No bookings yet.</h3>
								<p>Reserve tickets on any live drop and they will appear here.</p>
							</div>
						)}

						{myBookings.length > 0 && (
							<div className="bookings-list">
								{myBookings.map((booking) => {
									const cancellable = canCancelBooking(booking)
									const isCancelling = cancellingBookingId === booking.id
									return (
										<article className="booking-card" key={booking.id}>
											<div>
												<span>{booking.event.event_code}</span>
												<h3>{booking.event.title}</h3>
												<time dateTime={booking.event.starts_at}>{formatDate(booking.event.starts_at)}</time>
											</div>
											<div>
												<span>{booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}</span>
												<strong>{formatCents(priceCents(booking.total_price))}</strong>
												{booking.status && <span>{booking.status}</span>}
												{cancellable && (
													<button
														type="button"
														onClick={() => void handleCancelBooking(booking)}
														disabled={isCancelling}
													>
														{isCancelling ? 'Cancelling…' : 'Cancel'}
													</button>
												)}
											</div>
										</article>
									)
								})}
							</div>
						)}
					</section>
				</div>
			)}
		</div>
	)
}

export default App