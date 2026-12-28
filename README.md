# FounderOS — Business War Room

FounderOS is an evidence-first workspace for preparing and operating a wholesale distribution business. The existing React application is preserved while backend capabilities are added incrementally.

## Existing frontend

The current frontend includes Dashboard, Business Idea Vault, Master Business Plan, Market Research, Financial Planner (simplified estimator), Plan vs Reality, Business Analyst checklist (not connected AI), Risk Register, Decision History, Daily Research Journal, Learning Academy and JSON backup export.

Run the frontend from the repository root:

```bash
npm install
npm run dev
```

Create a frontend production build with `npm run build`.

## Backend foundation (Phase 1 in progress)

Requirements: Node.js 20+, MongoDB.

```bash
cd server
npm install
cp .env.example .env
# Edit .env and set a long random JWT_ACCESS_SECRET and MONGODB_URI
npm run dev
```

Current API endpoints:
- `GET /api/health` — process health.
- `GET /api/ready` — MongoDB readiness.
- `POST /api/auth/register` — creates a user and an owner business workspace.
- `POST /api/auth/login` — signs in and returns a short-lived access token.

Registration requires name, email, a password of at least 12 characters, and businessName. Authentication currently uses a bearer access token. Refresh-token rotation, email verification, password reset, MFA and production session management are not implemented yet.

## Data and safety

- Existing frontend records remain in browser localStorage under the `founderos` key. Export a JSON backup before making changes.
- Backend foundational schemas currently include User, Business, Membership and AuditEvent. Business CRUD modules and audit-event wiring are still pending.
- The backend is not yet connected to the frontend.
- No supplier quotations, competitor prices, demand, or financial figures are seeded as verified facts.
- Current frontend financial outputs are simplified estimates, not a full accounting or tax system.
- No live AI provider, market-data feed, WhatsApp, payment, bank or accounting integration is configured.
- Do not deploy with example secrets. Configure production secrets through the hosting provider's secret manager.

## Current implementation status

See [the audited implementation roadmap](docs/FOUNDEROS_IMPLEMENTATION_ROADMAP.md) for dependencies, data contracts, phased delivery and release acceptance gates.

A feature is only labelled tested after its relevant automated checks pass. This repository is under active development; do not treat the Phase 1 foundation as a production-ready ERP.


## Cloud Operations UI

The sidebar now includes **Cloud Operations**:
- Sign in or create a business workspace against the backend.
- Create and search retailer, supplier and product records.
- Archive records (soft delete).
- Keep the access token in tab-scoped session storage.
- The existing local-first FounderOS data is not automatically uploaded or merged.

For local development, create a root `.env` from `.env.example` and set:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Run MongoDB and the API in one terminal:

```powershell
cd server
npm install
Copy-Item .env.example .env
# Edit server/.env and configure MONGODB_URI and JWT_ACCESS_SECRET
npm run dev
```

Run the frontend in a second terminal from the repository root:

```powershell
npm install
npm run dev
```

The cloud UI currently covers authentication, retailer CRUD, supplier CRUD and product CRUD. Supplier quotation entry and the offer calculator API exist on the backend but are not yet exposed in the UI. Do not treat this development authentication flow as production-ready until email verification, recovery, refresh-session rotation, MFA and security testing are completed.

See [Phase 1 API documentation](docs/API_PHASE1.md) and [Feature Registry](docs/FEATURE_REGISTRY.md).
