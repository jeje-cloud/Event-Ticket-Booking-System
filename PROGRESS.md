# Progress

## Step 0 — Repository setup

- [x] 0.1 Initialize the monorepo root structure and baseline documentation.
- [x] 0.2 Add local PostgreSQL Compose configuration and native setup notes; Compose syntax validated and PostgreSQL previously started successfully with a healthy status. The container and network were later removed while preserving the named volume.
- [x] 0.3 Scaffold the FastAPI app test-first: confirmed RED (`/health` returned `404`), then added the minimal route returning `{"status": "ok"}`.

## Step 1 — Database and persistence

- [x] 1.1 Add PostgreSQL test fixtures and RED contracts for schema constraints and idempotent admin seeding; pytest collects all tests, and five fail at fixture setup because the database/models/admin-seed implementation is not present yet.
- [x] 1.2 Implement SQLAlchemy database setup and `users`, `events`, and `bookings` models with schema constraints.
- [x] 1.3 Initialize Alembic and generate the initial migration; verified tables, foreign keys, explicit unique constraints, `NUMERIC(10, 2)` pricing, and requested CHECK constraints in generated SQL. Created `event_booking_test` and verified `upgrade head` → `downgrade base` → `upgrade head`.
- [x] 1.4 Add idempotent, environment-configured admin seeding and default `user` role; applied the users.name/role-default migration to both local databases.
