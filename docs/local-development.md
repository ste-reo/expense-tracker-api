# Local Development Guide

This document explains how to start, inspect, verify and stop the Expense Tracker development environment.

## 1. Development Environment

| Service | Technology | Local Address | Startup |
|---|---|---|---|
| Frontend development | React + Vite | `http://localhost:5173` | `npm run dev` |
| Frontend container | React static build + Nginx | `http://localhost:8080` | Docker container |
| Backend | Node.js + Express | `http://localhost:3000` | `npm start` |
| Database | PostgreSQL 17 | `127.0.0.1:5432` | Docker container |

In development, Vite proxies API requests to the backend. The containerized
frontend uses Nginx to serve static assets and proxy API requests.

The Express backend connects to PostgreSQL using the `pg` connection pool.

PostgreSQL runs in Docker with a named volume for persistent database storage.

The Compose-managed deployment uses the external `expense-tracker-net` network
and external `expense_tracker_data` volume. Compose starts PostgreSQL,
Express and Nginx while preserving the existing host port bindings.

## 2. Starting the Environment

Start each application service in a separate terminal.

### Database

Start the PostgreSQL container:

```bash
docker start expense-tracker-db
```

Check its status:

```bash
docker ps
```

Check whether PostgreSQL is ready:

```bash
docker exec expense-tracker-db pg_isready -U expense_user -d expense_tracker
```

### Backend

Open a terminal:

```bash
cd ~/devops/expense-tracker-api/backend
npm start
```

The backend loads environment configuration from `.env`.

Expected default address:

`http://localhost:3000`

### Backend Container (Sprint 21)

Run these commands from the repository root. Build the backend image and
inspect it:

```bash
docker build -t expense-tracker-api:v1 ./backend
docker image ls expense-tracker-api
docker image inspect expense-tracker-api:v1
docker history expense-tracker-api:v1
```

Create the custom bridge network, then connect the existing PostgreSQL
container to it. Create the network only once, and connect the database
container only if it is not already attached:

```bash
docker network create expense-tracker-net
docker network inspect expense-tracker-net
docker network connect expense-tracker-net expense-tracker-db
```

Run the backend container with its runtime environment file, the database
container's DNS name, and a host-only port binding:

Check that host port `3000` is available before starting the container:

```bash
ss -ltnp | grep ':3000'
```

```bash
docker run -d \
  --name expense-tracker-api \
  --env-file backend/.env \
  -e DB_HOST=expense-tracker-db \
  --network expense-tracker-net \
  -p 127.0.0.1:3000:3000 \
  expense-tracker-api:v1
```

The explicit `DB_HOST` setting overrides any value from the environment file.
The backend connects to PostgreSQL over `expense-tracker-net`; the host
published port is for requests from the host, not container-to-container
traffic. Do not run the host `npm start` backend at the same time as this
container on port `3000`.

Inspect container status and application logs:

```bash
docker ps -a
docker logs expense-tracker-api
docker logs -f expense-tracker-api
```

Inspect network membership and details:

```bash
docker network inspect expense-tracker-net
docker inspect --format '{{json .NetworkSettings.Networks}}' expense-tracker-api
```

To stop and remove the backend container before recreating it with an updated
image or runtime configuration:

```bash
docker stop expense-tracker-api
docker rm expense-tracker-api
```

Run the `docker run` command above again to create the replacement container.
Rebuild the image first if the application source or Dockerfile has changed.
Removing the backend container does not remove the PostgreSQL container or its
named data volume.

### Frontend Container

Run these commands from the repository root. First validate the Nginx
configuration using a temporary Nginx container and a read-only bind mount:

```bash
docker run --rm \
  --network expense-tracker-net \
  -v "$(pwd)/frontend/nginx.conf:/etc/nginx/conf.d/default.conf:ro" \
  expense-tracker-frontend:v1 \
  nginx -t
```

The read-only configuration warning is expected because this temporary
container is only validating the mounted file. Nginx configuration validation
succeeded. The backend hostname must be resolvable on `expense-tracker-net`
during this check. Build and inspect the versioned frontend image:

```bash
docker build -t expense-tracker-frontend:v2 ./frontend
docker image ls expense-tracker-frontend
docker image inspect expense-tracker-frontend:v2
```

Create the frontend container on the shared application network and publish
Nginx's container port `80` on host loopback port `8080`:

```bash
docker run -d \
  --name expense-tracker-frontend \
  --network expense-tracker-net \
  -p 127.0.0.1:8080:80 \
  expense-tracker-frontend:v2
```

To deploy a new image version, build it with a new tag, then replace the
existing container so it uses that image. For example:

```bash
docker build -t expense-tracker-frontend:v3 ./frontend
docker stop expense-tracker-frontend
docker rm expense-tracker-frontend
docker run -d \
  --name expense-tracker-frontend \
  --network expense-tracker-net \
  -p 127.0.0.1:8080:80 \
  expense-tracker-frontend:v3
```

### Frontend Container Verification

Check the API health endpoints and expenses through the Nginx host port:

```bash
curl --max-time 10 -i http://localhost:8080/api/health
curl --max-time 10 -i http://localhost:8080/api/health/db
curl --max-time 10 -i http://localhost:8080/api/expenses
```

All three requests through the v2 frontend container returned HTTP 200.
Frontend v1 served static files but returned HTTP 404 for API requests because
it did not include the runtime API proxy. Frontend v2 includes the Nginx proxy
configuration.

Open `http://localhost:8080` for browser acceptance. All seven browser
acceptance checks passed, including CRUD and persistence verification. The
original `₦2,800` expense remained present. Nginx recovery after recreating the
backend container has not been tested.

### Frontend

Open another terminal:

```bash
cd ~/devops/expense-tracker-api/frontend
npm run dev
```

Open the address printed by Vite, normally:

`http://localhost:5173`

From the `frontend` directory, run the frontend checks and create a production
build with:

```bash
npm run lint
npm run build
```

Vite writes production build artifacts to `frontend/dist/`. The frontend
`.gitignore` excludes `dist/` and `dist-ssr/`; confirm the generated output is
ignored with:

```bash
git check-ignore -v dist/index.html
```

### Docker Compose Setup

On Ubuntu, install the Compose v2 Docker CLI plugin with the distribution
package:

```bash
sudo apt-get update
sudo apt-get install docker-compose-v2
docker compose version
```

Run Compose commands from the repository root, where `compose.yaml` is
located. Validate interpolation and the resolved configuration before
deployment:

```bash
docker compose --env-file backend/.env config --quiet
docker compose --env-file backend/.env config --services
docker compose --env-file backend/.env config --images
```

The quiet form validates configuration without printing secrets. The services
and images forms show resolved service names and image references. The full
resolved configuration may expose credentials, so avoid printing or sharing it.

`compose.yaml` declares `expense-tracker-db`, `expense-tracker-api` and
`expense-tracker-frontend`. It references existing backend and frontend images
rather than containing `build` sections. PostgreSQL and Express health checks
control startup order, while Nginx starts after Express reports healthy.

### Migrating Legacy Containers to Compose

Before migrating, confirm the existing containers and database baseline:

```bash
docker ps -a
docker exec expense-tracker-db pg_isready -h 127.0.0.1 \
  -U expense_user -d expense_tracker
curl --max-time 10 -i http://localhost:8080/api/health
curl --max-time 10 -i http://localhost:8080/api/health/db
curl --max-time 10 -i http://localhost:8080/api/expenses
```

Create a logical database backup before replacing containers:

```bash
mkdir -p ~/devops/backups

docker exec expense-tracker-db \
  pg_dump -U expense_user -d expense_tracker -Fc \
  > ~/devops/backups/expense_tracker.dump

ls -lh ~/devops/backups/expense_tracker.dump

docker exec -i expense-tracker-db pg_restore -l \
  < ~/devops/backups/expense_tracker.dump
```

The archive was 2.6 KB and readable. It is stored on the WSL filesystem, where
it is not independent from host or WSL storage. Full restoration remains
untested.

Stop and rename the legacy containers before starting the Compose services.
Renaming is a migration safeguard and allows Compose to create containers with
its configured names:

```bash
docker stop expense-tracker-frontend
docker stop expense-tracker-api
docker stop expense-tracker-db

docker rename expense-tracker-frontend expense-tracker-frontend-legacy
docker rename expense-tracker-api expense-tracker-api-legacy
docker rename expense-tracker-db expense-tracker-db-legacy

docker ps -a
```

The original containers should remain stopped while migration deployment is
verified. Preserve them until the Compose deployment and browser checks pass.

Deploy the three Compose services with the backend environment file:

```bash
docker compose --env-file backend/.env up -d
docker compose --env-file backend/.env ps
docker compose --env-file backend/.env logs --tail 50
```

PostgreSQL and Express become healthy before Nginx starts. Verify the services
and persisted expense:

```bash
curl --max-time 10 -i http://localhost:8080/api/health
curl --max-time 10 -i http://localhost:8080/api/health/db
curl --max-time 10 -i http://localhost:8080/api/expenses

docker exec expense-tracker-db psql \
  -U expense_user \
  -d expense_tracker \
  -c "SELECT id, amount FROM expenses WHERE id = 5;"
```

The migration verification preserved expense ID 5 with amount `2800.00`.
All seven browser CRUD verification checks passed. After verification, remove
only the stopped legacy containers:

```bash
docker rm expense-tracker-frontend-legacy
docker rm expense-tracker-api-legacy
docker rm expense-tracker-db-legacy
docker ps -a
```

The legacy containers were removed successfully.

### Docker Compose Command Reference

Use these commands from the repository root:

```bash
docker compose --env-file backend/.env up -d
docker compose --env-file backend/.env down
docker compose --env-file backend/.env stop
docker compose --env-file backend/.env start
docker compose --env-file backend/.env restart
docker compose --env-file backend/.env ps
docker compose --env-file backend/.env ps -a
docker compose --env-file backend/.env ps -a -q
docker compose --env-file backend/.env logs
docker compose --env-file backend/.env logs --tail=10
docker compose --env-file backend/.env logs -f --tail=5
docker compose --env-file backend/.env logs expense-tracker-api --tail=10
docker compose --env-file backend/.env exec expense-tracker-db \
  psql -U expense_user -d expense_tracker
docker compose --env-file backend/.env run --rm expense-tracker-api node --version
docker compose --env-file backend/.env config --quiet
docker compose --env-file backend/.env config --services
docker compose --env-file backend/.env config --images
```

- `up` creates or starts services and recreates containers when configuration
  or image state requires it.
- `down` stops and removes the managed containers and Compose-created network
  or other disposable resources; it does not remove the external named network
  or external named volume.
- `stop` stops containers without removing them.
- `start` starts existing stopped containers.
- `restart` stops and starts existing containers.
- `ps` displays Compose-managed container status; `ps -a` includes stopped
  containers and `ps -a -q` prints their IDs.
- `logs` displays service logs.
- `logs --tail=10` limits each selected log stream; `logs -f --tail=5`
  follows recent output. Add a service name for service-specific logs.
- `exec` runs a command in an existing running service container.
- `run` creates a temporary one-off service container; `--rm` removes it after
  exit.
- `config` interpolates and validates Compose configuration.

The database credentials belong in the environment file or Compose
interpolation data and must not be written into documentation or source.
The external network and volume must already exist before deployment. The
application images must also be available locally or built separately; Compose
currently references existing images rather than defining build instructions.

During backend shutdown, the container exit code was 1. A graceful shutdown
implementation remains unresolved.

### Compose Lifecycle Experiments

Stop and start the complete Compose stack without recreating containers:

```bash
docker compose --env-file backend/.env stop
docker inspect --format '{{.Name}} {{.Id}}' \
  expense-tracker-db expense-tracker-api expense-tracker-frontend
docker compose --env-file backend/.env ps
docker compose --env-file backend/.env start
docker inspect --format '{{.Name}} {{.Id}}' \
  expense-tracker-db expense-tracker-api expense-tracker-frontend
docker compose --env-file backend/.env ps
```

The stop/start experiment preserved container identities and database data.
Each container's ID stayed unchanged.

Remove and recreate the complete stack with its containers:

```bash
docker compose --env-file backend/.env down
docker compose --env-file backend/.env ps
docker ps -a
docker compose --env-file backend/.env up -d
docker inspect --format '{{.Name}} {{.Id}}' \
  expense-tracker-db expense-tracker-api expense-tracker-frontend
docker compose --env-file backend/.env ps
```

The down/up experiment recreated container identities while the external
network and external volume remained. The original expense record ID 5,
amount `2800.00`, remained after complete container recreation.

## 3. Verifying the Services

### Check the backend directly

```bash
curl http://localhost:3000/health
```

Expected response:

```json
{
  "status": "healthy",
  "message": "Expense Tracker API is running"
}
```

### Check database connectivity through Express

```bash
curl http://localhost:3000/health/db
```

Expected response:

```json
{
  "status": "healthy",
  "database": "connected"
}
```

The endpoint executes `SELECT 1` through the PostgreSQL connection pool.

If the database is unavailable, the endpoint returns HTTP 503.

### Sprint 21 Integration Results

The containerized backend integration was verified with these responses:

| Request | Result |
|---|---|
| `GET /health` | HTTP 200 |
| `GET /health/db` | HTTP 200 |
| `POST /expenses` | HTTP 201 |
| `GET /expenses` | HTTP 200 |
| `PUT /expenses/:id` | HTTP 200 |
| `DELETE /expenses/:id` | HTTP 204 |

### Retrieve Expenses

```bash
curl -i http://localhost:3000/expenses
```

The endpoint retrieves all records from the `expenses` table. Results are
ordered by `expense_date DESC`, then `created_at DESC`.

A successful request returns HTTP 200 and a JSON array. For example:

```json
[
  {
    "id": "1",
    "description": "Team lunch",
    "amount": "42.50",
    "category": "Food",
    "expense_date": "2026-12-29T23:00:00.000Z",
    "created_at": "2026-12-30T12:30:00.000Z"
  }
]
```

These values are illustrative and do not represent current database contents.
If expense retrieval fails, the endpoint returns HTTP 500 with
`{"error":"Failed to retrieve expenses"}`.

### Create an Expense

Send all required fields in the JSON request body:

```bash
curl -i -X POST http://localhost:3000/expenses \
  -H "Content-Type: application/json" \
  -d '{
    "description": "Team lunch",
    "amount": 42.50,
    "category": "Food",
    "expense_date": "2026-12-30"
  }'
```

A successful request returns HTTP 201 with the created row. For example:

```json
{
  "id": "1",
  "description": "Team lunch",
  "amount": "42.50",
  "category": "Food",
  "expense_date": "2026-12-29T23:00:00.000Z",
  "created_at": "2026-12-30T12:30:00.000Z"
}
```

These values are illustrative and do not represent current database contents.

Requests with missing or invalid required fields return HTTP 400 with
`{"error":"Invalid input"}`. Invalid input includes blank descriptions or
categories, non-positive or nonnumeric amounts, and impossible or incorrectly
formatted expense dates.

### Update an Expense

Replace all expense fields in the JSON request body:

```bash
curl -i -X PUT http://localhost:3000/expenses/1 \
  -H "Content-Type: application/json" \
  -d '{
    "description": "Updated team lunch",
    "amount": 45.75,
    "category": "Food",
    "expense_date": "2026-12-30"
  }'
```

The request requires `description`, `amount`, `category` and `expense_date`.
The same validation rules as expense creation apply. A successful update
returns HTTP 200 with the updated row. For example:

```json
{
  "id": "1",
  "description": "Updated team lunch",
  "amount": "45.75",
  "category": "Food",
  "expense_date": "2026-12-29T23:00:00.000Z",
  "created_at": "2026-12-30T12:30:00.000Z"
}
```

These values are illustrative and do not represent current database contents.
An invalid ID or invalid request input returns HTTP 400 with
`{"error":"Invalid expense ID"}` or `{"error":"Invalid input"}` respectively.
An ID that does not exist returns HTTP 404 with
`{"error":"Expense not found"}`. A database failure returns HTTP 500 with
`{"error":"Failed to update expense"}`.

### Delete an Expense

Delete an expense by its ID:

```bash
curl -i -X DELETE http://localhost:3000/expenses/1
```

A successful deletion returns HTTP 204 with no response body. An invalid ID
returns HTTP 400 with `{"error":"Invalid expense ID"}`. An ID that does not
exist returns HTTP 404 with `{"error":"Expense not found"}`. A database failure
returns HTTP 500 with `{"error":"Failed to delete expense"}`.

### Frontend End-to-End CRUD Verification

With PostgreSQL, the backend container and Vite running, open
`http://localhost:5173` and verify the expense workflow:

1. Create an expense and confirm it appears in the transactions list and total.
2. Reload the browser and confirm the expense is still listed.
3. Search for it and filter by its category.
4. Edit it and confirm the updated values appear.
5. Delete it, confirm the prompt, and verify that it disappears.

The frontend sends these operations through the Vite proxy using
`/api/expenses` and `/api/expenses/:id`. The corresponding API success statuses
are recorded in the Sprint 21 integration results above.

### Check the backend through the frontend proxy

```bash
curl http://localhost:5173/api/health
curl http://localhost:5173/api/health/db
```

The first request verifies frontend-to-backend communication.

The second verifies that the frontend proxy can reach the backend and that the backend can communicate with PostgreSQL.

### Check PostgreSQL directly

```bash
docker exec expense-tracker-db pg_isready -U expense_user -d expense_tracker
```

A successful response indicates PostgreSQL is accepting connections.

### Sprint 22 Outage Simulation and Recovery

These checks isolate the backend process from its PostgreSQL dependency.
Run them only in the local development environment.

#### Backend container outage

Stop the backend container and check the direct API address:

```bash
docker stop expense-tracker-api
docker ps -a
docker events --since 15m --until "$(date -Iseconds)" --filter container=expense-tracker-api
curl --max-time 10 -i http://localhost:3000/health
```

With the backend stopped, the request is refused and returns no HTTP status
because no process is serving port `3000`. Restore the same container and
verify the API:

```bash
docker start expense-tracker-api
docker logs --tail 50 expense-tracker-api
curl --max-time 10 -i http://localhost:3000/health
```

#### PostgreSQL container outage

Stop only PostgreSQL. The backend container should remain running:

```bash
docker stop expense-tracker-db
docker ps -a
curl --max-time 10 -i http://localhost:3000/health
curl --max-time 10 -i http://localhost:3000/health/db
curl --max-time 10 -i http://localhost:3000/expenses
```

The observed responses while PostgreSQL was unavailable were:

| Request | Observed result |
|---|---|
| `GET /health` | HTTP 200 |
| `GET /health/db` | HTTP 503 |
| `GET /expenses` | HTTP 500 |

Start PostgreSQL and check its logs and readiness:

```bash
docker start expense-tracker-db
docker logs --tail 50 expense-tracker-db
docker exec expense-tracker-db pg_isready -U expense_user -d expense_tracker
```

Immediately after startup, `pg_isready` initially returned no response. Repeat
the readiness check until PostgreSQL accepts connections, then verify recovery
through the still-running backend:

```bash
curl --max-time 10 -i http://localhost:3000/health/db
curl --max-time 10 -i http://localhost:3000/expenses
```

Backend connectivity recovered without restarting the backend, and the
original expense data remained intact. This exercise did not verify graceful
backend shutdown, production frontend serving, Docker Compose orchestration or
visual frontend recovery during an outage.

## 4. Inspecting the Environment

List running containers:

```bash
docker ps
```

List all containers, including stopped ones:

```bash
docker ps -a
```

View PostgreSQL logs:

```bash
docker logs expense-tracker-db
```

Inspect the persistent volume:

```bash
docker volume inspect expense_tracker_data
```

Inspect the database files inside the container:

```bash
docker exec expense-tracker-db ls -la /var/lib/postgresql/data
```

### Inspecting the Database Schema

Connect to PostgreSQL using the interactive `psql` client:

```bash
docker exec -it expense-tracker-db psql -U expense_user -d expense_tracker
```

Inside the PostgreSQL prompt, inspect the available tables:

```sql
\dt
```

Inspect the expenses table structure:

```sql
\d expenses
```

Exit the PostgreSQL client:

```sql
\q
```

### Applying Database Migrations

Database migrations are stored in:

`backend/database/migrations/`

To apply the initial migration to a fresh database, run this command from the project root:

```bash
docker exec -i expense-tracker-db psql -U expense_user -d expense_tracker < backend/database/migrations/001_create_expenses.sql
```

A successful execution returns:

`CREATE TABLE`

**Important:** This initial migration is currently applied manually. Do not reapply it to a database where the `expenses` table already exists. Automated migration tracking and execution have not yet been implemented.

## 5. Stopping the Environment

Stop the frontend and backend using:

`Ctrl + C`

Stop PostgreSQL:

```bash
docker stop expense-tracker-db
```

Stopping the container does not delete its named volume.

To start PostgreSQL again:

```bash
docker start expense-tracker-db
```

**Important:** Do not remove the named volume as part of normal shutdown. Removing the container and deleting the volume are different operations. Deleting the volume can permanently remove the database files stored in it.

## 6. Troubleshooting

### Backend port already in use

Check which process is listening:

```bash
ss -ltnp | grep ':3000'
```

### Frontend port already in use

Check the Vite port:

```bash
ss -ltnp | grep ':5173'
```

### PostgreSQL container is stopped

Check all containers:

```bash
docker ps -a
```

Start the existing container:

```bash
docker start expense-tracker-db
```

### Database connection fails

Confirm:
- PostgreSQL container is running.
- PostgreSQL is accepting connections.
- Database connection variables in `backend/.env` are correct.
- The backend can reach PostgreSQL on port `5432`.

Inspect PostgreSQL logs:

```bash
docker logs expense-tracker-db
```

### Backend health check fails

Confirm the backend is running with `docker ps -a` and inspect its output with
`docker logs expense-tracker-api` or the terminal where `npm start` was
executed.

### Backend cannot connect to PostgreSQL

Check network membership:

```bash
docker network inspect expense-tracker-net
```

Check name resolution and ICMP reachability from the backend container:

```bash
docker exec expense-tracker-api ping -c 3 expense-tracker-db
```

Check whether PostgreSQL's TCP port is reachable:

```bash
docker exec expense-tracker-api nc -zv -w 3 expense-tracker-db 5432
```

Then check database connectivity through the application's HTTP endpoint:

```bash
curl -i http://localhost:3000/health
curl -i http://localhost:3000/health/db
```

Ping tests ICMP and may be blocked independently of database access. Netcat
tests the TCP connection to port `5432`; `/health/db` checks PostgreSQL through
the backend's configured connection pool.

### Frontend cannot reach the backend

Confirm:
- The backend is running.
- The backend is listening on port `3000`.
- The Vite proxy forwards `/api` to `http://localhost:3000`.

## 7. Current Limitations

- The backend exposes API and database health-check endpoints and expense CRUD endpoints.
- PostgreSQL connectivity is implemented and verified.
- The initial `expenses` database schema has been created and verified.
- Database migrations are applied manually; automated migration tracking and execution are not implemented.
- The frontend currently displays backend health status rather than providing full expense management functionality.
- Database backup and recovery procedures have not yet been implemented.
