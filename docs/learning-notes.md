# Learning Notes — Expense Tracker

This document captures technical concepts learned while building and operating the Expense Tracker project.

The focus is on understanding what technologies do, why they are used, how they work and when their behaviour matters.

---

## 1. Docker Fundamentals

### Docker Image

An image is a packaged template used to create containers.

It contains the application, its dependencies and the filesystem required to run it.

In this project, we use:

`postgres:17-alpine`

This is the PostgreSQL 17 image based on Alpine Linux.

### Docker Container

A container is an instance created from an image.

It provides an isolated environment in which an application process runs.

Our PostgreSQL container is named:

`expense-tracker-db`

The container can be started, stopped, removed and recreated independently of the image.

### Container Writable Layer

A running container has a writable layer on top of its image's read-only layers.

Changes made inside the container that are not stored in a mounted volume generally live in this writable layer.

When the container is removed, its writable layer is removed too.

### Docker Volume

A volume provides storage managed independently of a container's writable layer.

Our PostgreSQL container uses a named volume:

`expense_tracker_data`

It is mounted at:

`/var/lib/postgresql/data`

This is where PostgreSQL stores its database files.

Because the volume exists independently of the container, we can remove and recreate the container while retaining the database files, provided we mount the same volume again.

**Important distinction:** Docker does not automatically preserve every piece of container data. Persistence depends on where the data is stored and how storage is configured.

### Container vs Volume Lifecycle

| Operation | Container | Named volume |
|---|---|---|
| `docker stop` | Stopped, still exists | Preserved |
| `docker rm` | Removed | Preserved |
| `docker volume rm` | Unchanged | Deleted |

### Why Volumes Matter

Databases need persistent storage because their data must survive application restarts and container replacement.

Without a persistent volume, removing a database container can result in losing the data stored in its writable layer.

---

## 2. Project Example: PostgreSQL in Docker

Our PostgreSQL setup:

- Image: `postgres:17-alpine`
- Container: `expense-tracker-db`
- Database: `expense_tracker`
- Database user: `expense_user`
- Host binding: `127.0.0.1:5432`
- Named volume: `expense_tracker_data`
- Container data directory: `/var/lib/postgresql/data`

PostgreSQL runs in Docker and is integrated with the Express backend through the pg Node.js driver and a connection pool.

## 3. Docker Container Runtime Architecture

Docker uses multiple components to create and manage containers.

### Docker Engine (dockerd)
The Docker daemon receives Docker API requests and manages Docker resources, including containers, images and networks.

### containerd
containerd manages the container lifecycle, including image management and container execution.

### runc
runc is a low-level OCI runtime. It uses the container configuration to create and start the container process.

It handles low-level setup such as namespaces, resource controls and the container's filesystem environment.

### OCI (Open Container Initiative)
OCI defines standards for container images and runtimes. These standards help different container tools work together.

### Simplified execution flow

Docker CLI → Docker Engine → containerd → runc → Container process

This is a simplified view of the execution flow, not a complete representation of every internal component.

### Key distinction

- Docker Engine: receives and manages Docker operations.
- containerd: manages container lifecycle operations.
- runc: creates and starts the container process.
- Container process: the actual application running inside the container.

## 4. PostgreSQL Integration and Connection Pooling

### PostgreSQL Driver (`pg`)

The `pg` package is a Node.js PostgreSQL client driver. It allows the Express backend to communicate with PostgreSQL, execute SQL queries and retrieve database results.

### Database Connection Pool

A connection pool maintains reusable database connections instead of creating a new connection for every request.

Our backend uses the `Pool` class from `pg`.

The pool:
- Maintains reusable database connections.
- Allows requests to share available connections.
- Limits the number of simultaneous connections.
- Queues requests when all pool connections are occupied, subject to pool and application timeouts.

The `pg` pool defaults to a maximum of 10 connections unless configured otherwise.

### Why Connection Pooling Matters

Creating a new database connection for every request introduces connection overhead and can exhaust PostgreSQL's available connections.

Pooling helps control connection usage and improves resource efficiency.

### Connection Limits and Horizontal Scaling

Each backend instance maintains its own connection pool.

For example:

- 1 backend instance × 10 connections = 10 potential connections.
- 5 backend instances × 10 connections = 50 potential connections.
- 12 backend instances × 10 connections = 120 potential connections.

Scaling backend instances therefore increases the potential database connection demand.

Database capacity must be considered when scaling application services.

Possible approaches include adjusting pool sizes, increasing database capacity and using connection poolers such as PgBouncer.

### Database Health Check

Our Express backend exposes `/health/db`.

It executes `SELECT 1` through the configured connection pool.

A successful query confirms that the backend can communicate with PostgreSQL and execute a basic query.

The endpoint returns HTTP 200 when successful and HTTP 503 when the database query fails.

### PostgreSQL Readiness vs Application Connectivity

`pg_isready` checks whether PostgreSQL is accepting connection attempts.

The Express `/health/db` endpoint goes further by testing database connectivity through the application's configured connection pool.

These checks answer different operational questions.

---

## 5. Database Schema and SQL Migrations

### Database Schema

A database schema defines the structure of a database, including its tables, columns, data types, constraints and relationships.

Our first table is `expenses`, created through:

`backend/database/migrations/001_create_expenses.sql`

It contains:

| Column | Type | Purpose |
|---|---|---|
| id | BIGINT | Automatically generated unique identifier |
| description | TEXT | Expense description |
| amount | NUMERIC(12,2) | Precise monetary value |
| category | TEXT | Expense category |
| expense_date | DATE | Date of expense |
| created_at | TIMESTAMPTZ | Record creation timestamp |

### SQL Constraints

Constraints enforce data integrity at the database level.

Our table uses:

- `PRIMARY KEY`: ensures each record has a unique identifier.
- `NOT NULL`: prevents required columns from containing NULL values.
- `CHECK (amount > 0)`: prevents zero or negative expense amounts.
- `DEFAULT NOW()`: automatically assigns a creation timestamp.

Database constraints protect data even when requests originate from different applications or services.

### Versioned SQL Migrations

A database migration is a version-controlled change to the database structure.

Our first migration is:

`001_create_expenses.sql`

Numbered migration files provide an ordered history of database changes.

Instead of manually creating tables inside PostgreSQL, we maintain SQL migration files in Git and execute them against the database.

This supports:

- Reproducible database setup.
- Version control and change tracking.
- Consistent database structures across environments.
- Auditing and controlled deployment.

### Applying a Migration

We applied our first migration using:

`docker exec -i expense-tracker-db psql -U expense_user -d expense_tracker < backend/database/migrations/001_create_expenses.sql`

The SQL file is supplied to the PostgreSQL CLI running inside the container.

PostgreSQL executes the SQL against the specified database.

### Verifying Database Changes

We inspected the resulting table using:

`\d expenses`

We also tested the database constraints:

- A negative amount was rejected.
- A valid expense was inserted and retrieved successfully.

This verified both the table structure and its data-integrity rules.

### Important Migration Consideration

A migration file records a database change, but simply storing it in Git does not automatically track whether it has already been executed.

As migration history grows, we will need a reliable way to record applied migrations and prevent accidental re-execution.

---

## 6. Persistence, Container Replacement and Data Recovery

### Container Replacement

Containers are replaceable execution environments.

Our PostgreSQL container was removed and recreated using the existing named volume:

`expense_tracker_data`

The database table and its records remained available after replacement.

This demonstrated the separation between container lifecycle and persistent storage.

### Persistence Is Not Backup

A Docker named volume protects data from ordinary container removal, provided the volume is retained.

However, it does not protect against:

- Accidental volume deletion.
- Docker host failure.
- Storage corruption.
- Data corruption within PostgreSQL.
- Other events that destroy or damage the underlying storage.

### Volume Deletion

Persistent data can still be deliberately deleted.

For example:

`docker volume rm expense_tracker_data`

This removes the named volume and its stored database files, provided it is no longer in use.

Removing a container and removing its named volume are separate operations.

### Backup and Recovery

A backup is a separate copy of database data that can be used to restore the database after data loss or corruption.

Backups should be stored outside the database volume they protect.

A recovery procedure must also be tested to confirm that backups are usable.

Backup and recovery procedures have not yet been implemented in this project.
## Local API timeouts and connection refused

The Node process on port 3000 was reported in the `Tl` state. A stopped process can retain its listening socket while being unable to handle requests, so even `/health` can time out. After the process exited, the port had no listener and requests were refused. The original cause of the stop was not established.

The expenses router and its mount were already present. PostgreSQL remained running. Starting the backend again from `backend` restored `/health`, `/health/db`, and `/expenses` with HTTP 200 responses. The database container and named volume were left untouched.

For future diagnosis, check `jobs -l` in the terminal that started the server, `ps -eo pid,stat,args` for the specific Node process, and `ss -ltnp "sport = :3000"` for the listener. A `T` state indicates a stopped process. Resume the known job with `fg` or stop that specific backend job and start it again with `npm start` from `backend`. Avoid terminating unrelated processes.

Verify each endpoint with `curl --max-time 5 -i http://localhost:3000/health`, then repeat for `/health/db` and `/expenses`. The database health endpoint distinguishes database connectivity from a nonresponsive HTTP process.
