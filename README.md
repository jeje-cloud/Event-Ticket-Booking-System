# Event Booking System

A full-stack Event Booking System built with **FastAPI**, **PostgreSQL**, **React**, **TypeScript**, and **Vite**, developed using Test-Driven Development (TDD). The application supports JWT-based authentication, role-based access control (`user` and `admin`), atomic seat reservation workflows, admin event and seat inventory management, and a personal booking history view.

## Repository layout

- `backend/` — Python API and database layer
- `frontend/` — React web application
- `prompts/` — project prompts and planning materials
- `PROGRESS.md` — implementation checklist and progress notes

## Planned stack

- **Backend:** Python, FastAPI, Pydantic v2, SQLAlchemy 2.0 (synchronous), Alembic, PostgreSQL
- **Authentication:** PyJWT for tokens; pwdlib with Argon2 for password hashing
- **Backend tests:** pytest, FastAPI TestClient, pytest-cov, using a real PostgreSQL test database
- **Frontend:** HTML5, CSS3, React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query
- **Frontend tests:** Vitest and React Testing Library
- **Local database:** PostgreSQL via Docker Compose, with a native-install alternative documented
- **Deployment:** Neon (database), Render (API), and Vercel (frontend), using free tiers

> Before deployment, check the providers' current free-tier limits; limits and terms can change.

## Local PostgreSQL

### Docker Compose (recommended)

Docker Desktop (Windows/macOS) or Docker Engine with the Compose plugin (Linux) is required. From the repository root, start the database with `docker compose up -d db`. The container publishes PostgreSQL only on localhost at port `5432` and reports healthy when it accepts connections. Defaults are database `event_booking`, user `event_app`, and password `local_dev_password`; these are for local development only. Set `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD` in a root `.env` file to override them. The matching application connection URL is `postgresql+psycopg://event_app:local_dev_password@localhost:5432/event_booking`.

Stop the service with `docker compose down`. The named `postgres_data` volume persists the database between stops. To remove the database and all its data, use `docker compose down -v`.

### Native PostgreSQL alternative

Install PostgreSQL 16 locally using the official installer for your operating system (for Windows, use the PostgreSQL Windows installer; on macOS, use the official installer or Homebrew; on Linux, use your distribution's package manager). During setup, create a database named `event_booking` and a dedicated role named `event_app` with a password. Ensure the server listens on localhost port `5432`, then configure the backend connection URL as `postgresql+psycopg://event_app:<your-password>@localhost:5432/event_booking`. Keep the credentials local and out of version control; the root `.env` file is ignored by Git.

### Initial admin account

Copy `backend/.env.example` to `backend/.env` and replace the example password before use. `seed_admin` reads `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_NAME` from the process environment or `.env`; credentials may also be passed directly to the function. Passwords are stored as Argon2 hashes. The seeder is safe to rerun: it reuses the account for the configured email rather than inserting a duplicate.

## Project decisions

- Monetary values use `NUMERIC(10,2)` in the database and Python `Decimal`; never use floating-point values for money.
- Timestamps are stored as timezone-aware UTC and displayed in the browser's local time.
- Event codes are trimmed and uppercased before uniqueness checks.
- New events cannot be dated in the past.
- `PUT` does not change seat count; the add-seats operation does. This avoids overwriting concurrent bookings.
- An event with any booking cannot be deleted; deletion returns `409 Conflict` so booking history survives.
- Errors use the shape `{"error": {"code": "...", "message": "..."}}`, including validation errors.
- Status codes: `401` when not logged in, `403` when not permitted, `404` when missing, `409` for conflicts, and `422` for invalid input.

## My AI Usage

### Tools Used
- **GitHub Copilot** (primary IDE assistant for initial TDD test scaffolding, FastAPI routes, SQLAlchemy models, and React/TypeScript components).
- **Gemini** (used for debugging role-based authentication hydration, wiring `GET /auth/me` on the frontend, resolving `.bookings-modal` desktop CSS layout, verifying PostgreSQL booking state, and preparing submission documentation).

### How AI Was Used & Verified
1. **Test-Driven Scaffolding & Backend API:** AI assisted in drafting Pytest test cases and FastAPI endpoint handlers for authentication, role-based access control (`admin` vs. `user`), event management, and booking transactions. Every endpoint was verified against a live local PostgreSQL instance and `pytest`.
2. **Frontend Auth Hydration & UI Fixes:** When Copilot hit usage limits mid-implementation, Gemini was used to inspect `src/App.tsx`, `src/api/client.ts`, `src/utils/auth.ts`, and `src/drop.css`, complete `/auth/me` role/name hydration on mount and login, gate admin controls (`Create event`, `Add seats`), and add desktop modal styling for `.bookings-modal`.
3. **Human Review & Quality Control:** All AI-generated code and CSS were manually inspected, verified via browser DevTools (Network & LocalStorage), and validated with `pytest`, `npm test -- --run`, `npm run lint`, and `npm run build`.
4. **Raw Prompt Logs:** Unedited conversation histories from all AI sessions used during this assessment are preserved in the [`prompts/`](./prompts) directory at the root of this repository.


## Live Deployment

- **Frontend (Vercel):** https://event-ticket-booking-system-brown.vercel.app/
- **Backend API (Render):** https://event-ticket-booking-system-f4xl.onrender.com
- **API Docs (Swagger):** https://event-ticket-booking-system-f4xl.onrender.com/docs
