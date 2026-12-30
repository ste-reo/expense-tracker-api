# Expense Tracker — Architecture

## 1. Project Overview

Expense Tracker is a web application designed to help users record and manage their expenses.

The project uses a monorepo structure to manage the frontend, backend and supporting infrastructure in one repository.

## 2. Current Architecture

### Frontend
- Technology: React + Vite
- Responsibility: User interface and user interactions.
- Current functionality: Displays backend health status.
- Development port: `5173`
- Status: Implemented.

### Backend
- Technology: Node.js + Express
- Responsibility: API endpoints and application logic.
- Database client: `pg`
- Connection management: PostgreSQL connection pool.
- Current endpoints:
  - `/health` — Checks whether the API is running.
  - `/health/db` — Checks connectivity to PostgreSQL.
  - `GET /expenses` — Retrieves expenses from PostgreSQL.
  - `POST /expenses` — Creates an expense in PostgreSQL.

#### Expense Retrieval

`GET /expenses` uses the existing Express router mounted at `/expenses` to query
the PostgreSQL `expenses` table. The query retrieves `id`, `description`,
`amount`, `category`, `expense_date` and `created_at`, ordered by
`expense_date DESC`, then `created_at DESC`.

Successful requests return HTTP `200` with a JSON array. Retrieval failures
return HTTP `500` with `{"error":"Failed to retrieve expenses"}`.

#### Expense Creation

`POST /expenses` uses the existing Express router mounted at `/expenses`. It
requires `description`, `amount`, `category` and `expense_date` in the request
body.

Valid input is inserted into the PostgreSQL `expenses` table using a parameterized
SQL `INSERT` statement. The query uses `RETURNING` to return the created row,
including `id`, `description`, `amount`, `category`, `expense_date` and
`created_at`.

Successful creation returns HTTP `201` with the created expense. Invalid request
input returns HTTP `400`, and a database failure returns HTTP `500`.

- Environment configuration: `.env` using `dotenv`.
- Default port: `3000`
- Status: Implemented.

### Database
- Technology: PostgreSQL 17
- Responsibility: Persistent storage of application data.
- Runtime: Docker container (`expense-tracker-db`).
- Container port: `5432`
- Persistent storage: Docker named volume (`expense_tracker_data`).
- Connection: Express connects through the `pg` connection pool.
- Status: Running in Docker and successfully integrated with the backend.
- Schema: `expenses` table created through a versioned SQL migration.
- Migration: `backend/database/migrations/001_create_expenses.sql`
- Schema status: Implemented and verified; migration is currently applied manually.

The database container can be removed and recreated using the existing named
volume. The database schema and records remain available when the same volume
is mounted.

The named volume is independent of the container but is not a backup.

## 3. Infrastructure and Communication

### Frontend to Backend

The frontend communicates with the backend through HTTP requests.

Vite provides a development proxy:
- Frontend requests use the `/api` prefix.
- Requests are forwarded to `http://localhost:3000`.
- The `/api` prefix is removed before forwarding.

For example:

`/api/health` → `http://localhost:3000/health`

`/api/health/db` → `http://localhost:3000/health/db`

### Backend to Database

The Express backend connects to PostgreSQL using the Node.js `pg` library.

A connection pool is configured in:

`backend/src/config/db.js`

Database connection settings are supplied through environment variables:

- `DB_HOST`
- `DB_PORT`
- `DB_NAME`
- `DB_USER`
- `DB_PASSWORD`

The connection pool allows the backend to reuse database connections instead of establishing a new connection for every request.

The `/health/db` endpoint executes a lightweight SQL query (`SELECT 1`) to verify database connectivity.

The `/expenses` endpoint is implemented using the existing Express router mounted at `/expenses`.
It sends a PostgreSQL query to the existing `expenses` table to select `id`,
`description`, `amount`, `category`, `expense_date` and `created_at`.
The query orders records by `expense_date DESC`, then `created_at DESC`.

When retrieval succeeds, the Express router returns HTTP `200` with the result
rows as a JSON array. If the database retrieval fails, it logs the database
error and returns HTTP `500` with the generic JSON message
`{"error":"Failed to retrieve expenses"}`.

### Database Persistence

PostgreSQL runs inside a Docker container.

A Docker named volume, `expense_tracker_data`, is mounted at:

`/var/lib/postgresql/data`

This keeps database files outside the container's writable layer, allowing the data to survive container removal when the same volume is reused.
The named volume is managed independently of the container. Removing the
container does not normally remove this named volume, but explicitly deleting
the volume will remove its stored database files.

## 4. Repository Structure

- `frontend/` — React application.
- `backend/` — Express API.
  - `src/config/` — Database connection configuration.
  - `database/migrations/` — Version-controlled SQL database migrations.
- `docs/` — Technical documentation.
- `README.md` — Project introduction and setup guide.

## 5. Architectural Decisions

### Monorepo

The frontend and backend are maintained in one Git repository.

Reasons:
- Centralized version control.
- Easier coordination between application components.
- Shared documentation.
- Independent development of application components.

### Separation of Concerns

The frontend handles presentation and user interaction, while the backend handles API requests and application logic.

Database connection management is separated into its own module, keeping database configuration independent of the Express server.

The database is responsible for persistent data storage.

### PostgreSQL in Docker

PostgreSQL runs in a Docker container rather than being installed directly into the WSL environment.

Reasons:
- Consistent database environment.
- Isolation from the host environment.
- Easier container lifecycle management.
- Persistent storage through a named volume.

A named volume provides persistence across container replacement, but backups
are still required for disaster recovery.

## 6. Current Development Status

### Implemented
- Express backend initialized.
- API health-check endpoint available at `/health`.
- Backend environment configuration using `dotenv`.
- React + Vite frontend initialized.
- Frontend successfully communicates with the backend through the Vite proxy.
- PostgreSQL 17 running in Docker.
- Docker named volume configured for database persistence.
- PostgreSQL connection pool configured using `pg`.
- Express successfully connects to PostgreSQL.
- Database health-check endpoint available at `/health/db`.
- Database connectivity verified directly and through the Vite proxy.
- Initial expenses database schema created and verified.
- Expense retrieval endpoint available at `/expenses`.
- Expense creation endpoint available at `/expenses`.
- Version-controlled SQL migration applied successfully.
- Database constraints tested for valid and invalid expense amounts.
- Database persistence verified after container removal and recreation.

### Pending
- Implement remaining expense management endpoints (update and delete).
- Establish automated migration tracking and execution.
- Implement database backup and recovery procedures.
