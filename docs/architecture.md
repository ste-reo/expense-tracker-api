# Expense Tracker — Architecture

## 1. Project Overview

Expense Tracker is a web application designed to help users record and manage their expenses.

The project uses a monorepo structure to manage the frontend, backend and supporting infrastructure in one repository.

## 2. Current Architecture

### Frontend
- Technology: React + Vite for development and production builds; Nginx for
  container runtime.
- Responsibility: User interface and user interactions.
- Current functionality: Lists, creates, updates and deletes expenses; calculates
  total spending; supports search and category filtering.
- Categories: Predefined categories and user-created categories, with custom
  categories persisted in browser `localStorage`.
- Reliability: Displays loading and error states, retains previously loaded
  data after refresh failures, and provides a retry action.
- Static files: Nginx serves the built application from
  `/usr/share/nginx/html`.
- Image: `expense-tracker-frontend:v2`, built with `node:22-alpine` and served
  by `nginx:alpine`.
- Container: `expense-tracker-frontend`.
- Host binding: `127.0.0.1:8080` to container port `80`.
- API communication: Nginx runtime reverse proxy forwards `/api/` requests to
  the backend; the Vite proxy is used only by the development server.
- Development port: `5173`
- Status: Containerized frontend and API proxy implemented.

### Backend
- Technology: Node.js + Express
- Responsibility: API endpoints and application logic.
- Image: `expense-tracker-api:v1` based on `node:22-alpine`.
- Container: `expense-tracker-api`.
- Database client: `pg`
- Connection management: PostgreSQL connection pool.
- Current endpoints:
  - `/health` — Checks whether the API is running.
  - `/health/db` — Checks connectivity to PostgreSQL.
  - `GET /expenses` — Retrieves expenses from PostgreSQL.
  - `POST /expenses` — Creates an expense in PostgreSQL.
  - `PUT /expenses/:id` — Updates an expense in PostgreSQL.
  - `DELETE /expenses/:id` — Deletes an expense from PostgreSQL.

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

The current runtime architecture runs the React frontend in the
`expense-tracker-frontend` Nginx container, with the Express backend and
PostgreSQL database in separate containers. All three containers share
`expense-tracker-net`. The frontend is published on host port `8080`, the
backend on `3000`, and PostgreSQL on `5432`, each bound to host loopback.

The database container can be removed and recreated using the existing named
volume. The database schema and records remain available when the same volume
is mounted.

The named volume is independent of the container but is not a backup.

### Docker Compose Management

Docker Compose is the declarative lifecycle manager for the three application
containers. `compose.yaml` defines:

- `expense-tracker-db` using `postgres:17-alpine`.
- `expense-tracker-api` using `expense-tracker-api:v1`.
- `expense-tracker-frontend` using `expense-tracker-frontend:v2`.

The database and application containers retain their existing names and host
port mappings. Compose uses the external `expense-tracker-net` network, so
container DNS names remain available through Docker DNS. It also uses the
external `expense_tracker_data` volume at
`/var/lib/postgresql/data`, preserving database files across container removal
and recreation.

Compose health checks establish startup readiness. PostgreSQL reports healthy
after `pg_isready` succeeds. Express reports healthy after
`GET /health/db` succeeds through its database connection pool. Frontend
startup waits until Express is healthy. Nginx does not currently have a health
check.

The Compose dependency conditions control startup and recreation order. They
do not continuously repair an application after a runtime failure. A restart
policy can respond when a container process exits, including exit code 1, but
it does not react to an unhealthy status alone. Compose readiness dependencies
are startup management, not continuous failure recovery.

Nginx startup occurred after Express was healthy, and all three API endpoints
plus browser functionality were verified through port 8080. Nginx readiness
was not measured through a dedicated health check.

## 3. Infrastructure and Communication

### Browser to Backend and Database Request Flow

At runtime, the browser loads the React static assets from Nginx at
`http://localhost:8080`. Expense CRUD calls use the relative `/api/expenses`
path. Nginx also makes `/api/health` and `/api/health/db` available for manual
checks; the React application itself does not call those health endpoints.

For an API request, the flow is browser → frontend Nginx → Express API →
PostgreSQL. Nginx matches `/api/`, then forwards the request over
`expense-tracker-net` to `expense-tracker-api:3000`. Its `proxy_pass` URI
replaces the matched `/api/` prefix, so `/api/expenses` reaches Express as
`/expenses`. Express handles the route and uses its PostgreSQL connection pool
to query `expense-tracker-db:5432`.

Nginx forwards the `Host`, `X-Real-IP`, `X-Forwarded-For` and
`X-Forwarded-Proto` headers. Requests for static files are served from
`/usr/share/nginx/html`; `try_files` falls back to `index.html` for client-side
application routes.

For local development, Vite instead proxies `/api` requests directly to
`http://localhost:3000` and removes the `/api` prefix. This development proxy
is separate from the Nginx runtime proxy in the frontend container.

### Backend Containerization

The backend runs in the `expense-tracker-api` container, built from the
`expense-tracker-api:v1` image based on `node:22-alpine`. Its host port is
published as `127.0.0.1:3000:3000`, making the API available on the host at
`http://localhost:3000`. The PostgreSQL container is named
`expense-tracker-db`, runs `postgres:17-alpine`, and publishes its port as
`127.0.0.1:5432:5432` for local database access.

The frontend, backend and database containers are attached to the custom
bridge network `expense-tracker-net`. Nginx resolves the backend as
`expense-tracker-api` on port `3000`; the backend resolves PostgreSQL as
`expense-tracker-db` on port `5432`. Container-to-container traffic uses these
internal names and ports, not the host-published ports or `localhost`.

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

The container receives runtime configuration from `backend/.env`; the
`DB_HOST` value is set to `expense-tracker-db` when the backend container is
started. Credentials are supplied at runtime rather than copied into the
backend image.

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

The backend container is replaceable and does not store persistent application
data. Expense records remain in PostgreSQL's `expense_tracker_data` volume when
the backend container is stopped, removed or recreated.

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
- React frontend supports expense listing, creation, editing and deletion.
- Expense search, category filtering, custom categories and total calculation
  are implemented.
- Custom categories persist in browser `localStorage`; loading errors provide a
  retry action and previously loaded expense data is retained on refresh failure.
- Containerized React build is served by Nginx in
  `expense-tracker-frontend:v2`; Nginx proxies API requests to Express.
- Frontend, backend and PostgreSQL containers share `expense-tracker-net`.
- PostgreSQL 17 running in Docker.
- Docker named volume configured for database persistence.
- PostgreSQL connection pool configured using `pg`.
- Express successfully connects to PostgreSQL.
- Database health-check endpoint available at `/health/db`.
- Database connectivity verified directly and through the Vite proxy.
- Initial expenses database schema created and verified.
- Expense retrieval endpoint available at `/expenses`.
- Expense creation endpoint available at `/expenses`.
- Expense update and delete endpoints available at `/expenses/:id`.
- Backend container image and custom Docker network integrated with PostgreSQL.
- Docker Compose manages database, API and frontend containers with external
  network and volume resources.
- PostgreSQL and Express startup readiness was verified through Compose health
  checks and `depends_on` conditions; Nginx startup and end-to-end proxy
  functionality were verified separately.
- Logical database backup creation and archive inspection were completed.
- Version-controlled SQL migration applied successfully.
- Database constraints tested for valid and invalid expense amounts.
- Database persistence verified after container removal and recreation.

### Pending
- Establish automated migration tracking and execution.
- Test full logical backup restoration and establish off-host backup procedures.
- Add a frontend Nginx health check.
- Define image builds in Compose instead of referencing existing image tags.
