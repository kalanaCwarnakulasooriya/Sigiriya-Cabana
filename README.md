# Sigiriya Cabana — Boutique Eco-Luxury Booking Platform

Monorepo for the 3-cabana eco-luxury property in Sigiriya, Sri Lanka.

## Structure

- `backend/` — Node.js, Express, TypeScript, Mongoose REST API, JWT Auth, Multer uploads, and seed script (Phase 1).
- `frontend/` — React, Vite, TypeScript, Tailwind CSS client & admin panel (Phase 2).

## Quick Start (Backend)

```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run dev
```

Default seeded admin credentials: `admin` / `admin123` (change immediately after login).
