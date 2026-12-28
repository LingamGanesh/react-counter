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
