# Local Development Guide

This document explains how to start, inspect, verify and stop the Expense Tracker development environment.

## 1. Development Environment

| Service | Technology | Local Address | Startup |
|---|---|---|---|
| Frontend | React + Vite | `http://localhost:5173` | `npm run dev` |
| Backend | Node.js + Express | `http://localhost:3000` | `npm start` |
| Database | PostgreSQL 17 | `127.0.0.1:5432` | Docker container |

The frontend communicates with the backend through the Vite development proxy.

The Express backend connects to PostgreSQL using the `pg` connection pool.

PostgreSQL runs in Docker with a named volume for persistent database storage.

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

### Frontend

Open another terminal:

```bash
cd ~/devops/expense-tracker-api/frontend
npm run dev
```

Open the address printed by Vite, normally:

`http://localhost:5173`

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

Confirm the backend is running, then inspect the terminal where `npm start` was executed.

### Frontend cannot reach the backend

Confirm:
- The backend is running.
- The backend is listening on port `3000`.
- The Vite proxy forwards `/api` to `http://localhost:3000`.

## 7. Current Limitations

- The backend exposes API and database health-check endpoints.
- PostgreSQL connectivity is implemented and verified.
- The initial `expenses` database schema has been created and verified.
- Database migrations are applied manually; automated migration tracking and execution are not implemented.
- Expense creation and retrieval API endpoints are implemented; update and delete endpoints are not yet implemented.
- The frontend currently displays backend health status rather than providing full expense management functionality.
- Database backup and recovery procedures have not yet been implemented.