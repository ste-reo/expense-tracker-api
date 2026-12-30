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
- Current functionality: Health-check endpoint at `/health`.
- Default port: `3000`
- Environment configuration: `.env` using `dotenv`.
- Status: Implemented.

### Database
- Technology: PostgreSQL 17
- Responsibility: Persistent storage of application data.
- Runtime: Docker container (`expense-tracker-db`).
- Container port: `5432`
- Persistent storage: Docker named volume (`expense_tracker_data`).
- Status: Running in Docker; backend integration pending.

## 3. Infrastructure and Communication

### Frontend to Backend

The frontend communicates with the backend through HTTP requests.

Vite provides a development proxy:
- Frontend requests use the `/api` prefix.
- Requests are forwarded to `http://localhost:3000`.
- The `/api` prefix is removed before forwarding.

For example:

`/api/health` → `http://localhost:3000/health`

### Backend to Database

The backend will connect to PostgreSQL to store and retrieve expense records.

This connection has not yet been implemented.

### Database Persistence

PostgreSQL runs inside a Docker container.

A Docker named volume, `expense_tracker_data`, is mounted at:

`/var/lib/postgresql/data`

This keeps database files outside the container's writable layer, allowing the data to survive container removal when the same volume is reused.

## 4. Repository Structure

- `frontend/` — React application.
- `backend/` — Express API.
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
- Health-check endpoint available at `/health`.
- Backend environment configuration using `dotenv`.
- React + Vite frontend initialized.
- Frontend successfully communicates with the backend.
- PostgreSQL 17 running in Docker.
- Docker named volume configured for database persistence.

### Pending
- Connect Express to PostgreSQL.
- Implement expense management API endpoints.
- Build expense management functionality in the frontend.
- Containerize the application services.
- Deploy the application to AWS.