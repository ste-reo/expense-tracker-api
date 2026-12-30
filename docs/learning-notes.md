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
