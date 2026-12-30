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
- Current endpoints:
  - `/health` — Checks whether the API is running.
  - `/health/db` — Checks connectivity to PostgreSQL.
- Database client: `pg`
- Connection management: PostgreSQL connection pool.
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

### Database Persistence

PostgreSQL runs inside a Docker container.

A Docker named volume, `expense_tracker_data`, is mounted at:

`/var/lib/postgresql/data`

This keeps database files outside the container's writable layer, allowing the data to survive container removal when the same volume is reused.

## 4. Repository Structure

- `frontend/` — React application.
- `backend/` — Express API.
  - `src/config/` — Database connection configuration.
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

### Pending
- Implement expense management API endpoints.
- Implement database schema and expense tables.
- Build expense management functionality in the frontend.
- Containerize the application services.
- Deploy the application to AWS.