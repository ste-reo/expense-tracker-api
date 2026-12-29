# Expense Tracker — Architecture

## 1. Project Overview

Expense Tracker is a web application designed to help users
record and manage their expenses.

The project uses a monorepo structure to manage the frontend,
backend and supporting infrastructure in one repository.

## 2. Current Architecture

### Frontend
- Technology: React + Vite
- Responsibility: User interface and user interactions.
- Status: Planned.

### Backend
- Technology: Node.js + Express
- Responsibility: API endpoints and application logic.
- Current functionality: Health-check endpoint.
- Status: Implemented.

### Database
- Technology: PostgreSQL
- Responsibility: Persistent storage of expense records.
- Status: Planned.

## 3. Repository Structure

- `frontend/` — Frontend application.
- `backend/` — Backend API.
- `docs/` — Technical documentation.
- `README.md` — Project introduction and setup guide.

## 4. Architectural Decisions

### Monorepo

The frontend and backend are maintained in one Git repository.

Reasons:
- Centralized version control.
- Easier coordination between application components.
- Shared documentation.
- Independent development of frontend and backend.

### Separation of Concerns

The frontend handles presentation and user interaction,
while the backend handles API requests and application logic.

This separation makes the application easier to maintain,
test and troubleshoot.

## 5. Frontend-Backend Communication

The application will use a REST API for communication
between the React frontend and Express backend.

The frontend will send HTTP requests to backend endpoints.
The backend will validate and process requests before
interacting with PostgreSQL.

API responses will use JSON.

REST was selected because it is simple, widely supported,
and suitable for the application's requirements.

## 6. Current Development Status

### Implemented
- Express backend initialized.
- Health-check endpoint available at `/health`.
- Backend can be started using `npm start`.

### Planned
- React + Vite frontend.
- Expense management API endpoints.
- PostgreSQL integration.
- Docker containerization.
- AWS deployment.
