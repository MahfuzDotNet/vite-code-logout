# EchoScript.AI

## Overview
EchoScript.AI is a transcription application with a React frontend and FastAPI backend. The frontend provides an advanced transcription UI built with React, TailwindCSS, and Framer Motion.

## Project Structure
- `/src` - React frontend source code (Vite + React + TailwindCSS)
- `/echoscript-backend` - FastAPI backend application
- `/public` - Static assets for frontend
- `/assets` - Additional assets

## Development

### Frontend
The frontend runs on port 5000 using Vite:
```bash
npm run dev -- --host 0.0.0.0 --port 5000
```

### Backend
The backend runs on port 8000 using uvicorn:
```bash
cd echoscript-backend && uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

The frontend proxies `/api` and `/v1` requests to the backend.

## Technology Stack
- **Frontend**: React 18, Vite, TailwindCSS, Framer Motion, React Router
- **Backend**: FastAPI, SQLAlchemy, PostgreSQL, Stripe integration
- **Authentication**: Auth0 integration

## Configuration
- Frontend port: 5000
- Backend port: 8000
- API proxy configured in vite.config.js

## Workflows
- **Frontend**: `npm run dev` - Runs Vite dev server on port 5000
- **Backend**: `uvicorn app.main:app` - Runs FastAPI server on port 8000

## Notes
- The backend requires additional configuration (database, API keys) to function fully
- Frontend displays a loading state when backend is unavailable
- Stripe integration requires STRIPE_SECRET_KEY environment variable
