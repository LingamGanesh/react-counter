# FounderOS 2.0 — Audited Implementation Roadmap

## Repository audit (2026-12-28)

- Base: `business-war-room` branch; preserve the existing application and its browser data.
- Frontend: React 18, Vite 6, JavaScript ES modules, lucide-react.
- Existing UI: single-page React application in `src/main.jsx` with styles in `src/style.css`.
- Existing persistence: browser `localStorage` under the `founderos` key; JSON export is available.
- Existing modules: Dashboard, Idea Vault, Master Plan, Market Research, Financial Planner, Plan vs Reality, Business Analyst checklist, Risk Register, Decision History, Research Journal, Learning Academy, JSON backup export.
- Current limitations: no backend, MongoDB, authentication, cloud sync, live AI provider, verified market-data feeds, supplier integrations, or automated testing suite.
- The current Financial Planner is a simplified estimator; it is not a full accounting system. Current Market Research data is user-entered and must remain labelled unverified until evidence is attached and reviewed.

## Non-negotiable data and business rules

1. Never overwrite or silently discard existing localStorage data.
2. Create timestamped exports and an explicit migration path before changing persistence.
3. Clearly distinguish verified evidence, user-entered assumptions, estimates, and missing data.
4. Never seed fake retailer contacts, supplier quotations, competitor prices, sales, or profit as real records.
5. Every price/evidence record must retain source, collection date, unit/specification, tax/delivery inclusion, and verification status where applicable.
6. Never approve procurement solely from booked demand; check confirmed orders, supplier payment terms, available cash, transport and other landed costs.
7. Commission eligibility is based on delivered and paid orders, not merely booked orders.
8. No external communication, payment, purchase, or other consequential action without explicit human approval.
9. Keep secrets server-side. Do not put AI, email, WhatsApp, database, or payment credentials in frontend code.
10. Tax/legal modules provide recordkeeping and sourced educational guidance, not a claim of professional compliance certification.

## Target architecture

Use a modular monolith initially; do not introduce microservices before operational scale requires them.

- `client/`: React + Vite UI, feature modules, shared UI, API client, auth/session handling.
- `server/`: Node.js + Express REST API, middleware, validation, controllers, services, repositories.
- MongoDB: Mongoose schemas, indexes, timestamps, tenant/business scoping.
- Auth: password hashing, short-lived access sessions, refresh/session rotation, RBAC, rate limits, audit events.
- Tests: unit tests for pure calculations and services; API integration tests; frontend workflow tests; production build in CI.
- AI adapter: server-side provider abstraction; disabled until credentials are configured. AI output must cite retrieved records and label uncertainty; deterministic finance calculations remain ordinary tested code.
- Deployment: separate client/server configuration, health endpoint, environment validation, secure headers, logging and backup/restore documentation.

## Feature dependency map

```text
Business / workspace + users + roles + audit trail
  ├── Mandals / villages / territories
  │     └── Retailer CRM
  │           ├── visits / consent / follow-ups
  │           └── pre-orders / order history / collections
  ├── Product catalogue + units + SKU
  │     ├── supplier catalogue + quotations + evidence
  │     └── weekly offers + pricing calculator
  │           └── campaigns + retailer order booking
  ├── Orders + order lines + status history
  │     ├── procurement requests + purchase orders
  │     ├── goods receipt + inventory (later phase)
  │     └── dispatch + proof of delivery (later phase)
  └── Finance ledger foundation
        ├── landed cost / contribution calculations
        ├── receivables / payables / cash position
        └── cash gate for procurement and expansion

Evidence records (source/date/status) connect market, competitor and supplier data.
AI Mentor (later) reads authorized business records + evidence + deterministic calculations.
```

## Phased implementation

### Phase 0 — Preserve and establish quality gates
- Keep the existing FounderOS branch and open PR untouched.
- Work on a separate feature branch.
- Add feature registry, architecture notes, environment example and CI checks.
- Add baseline build and tests before replacing or reorganizing UI code.

### Phase 1 — Core business foundation
- Modular client structure and typed/validated API contracts (JavaScript + schema validation).
- Express server, MongoDB connection, health/readiness endpoints, central error handling and request validation.
- Business/workspace, user, role, audit-log, mandal and village foundations.
- Retailer CRUD, consent metadata, contact history, segmentation, follow-up dates.
- Supplier CRUD, supplier contacts and supplier quotation records with evidence status.
- Product/SKU catalogue, category, unit and product price history.
- Weekly offer calculator with quantity tiers, all entered variable costs, contribution, break-even quantity and working-capital warning.
- Order and order-line foundation with explicit statuses and status history.
- Local-first migration/export safeguards; no automatic destructive migration.

### Phase 2 — Procurement, inventory and sales operations
- Quotation comparison and purchase approvals.
- Purchase orders, goods receipt, inventory movements, batch/expiry and returns.
- Sales representative territories, visits, targets and paid-delivered commission rules.
- Retailer pre-orders, order consolidation, dispatch, delivery proof and payment status.
- Supplier payable and retailer receivable records.

### Phase 3 — Finance, logistics and analytics
- Cashbook, operating expense records, cash-flow projection, working-capital dashboard.
- Route/vehicle cost records, delivery allocation and route contribution.
- Product, retailer, supplier, order and territory analytics.
- Scenario simulation with explicit assumptions and no fabricated inputs.

### Phase 4 — AI and automation
- Server-side AI provider adapter with secret management and usage controls.
- Retrieval restricted by user role and workspace; citations to internal evidence.
- Specialized agents as bounded workflows, not autonomous actors with unrestricted tools.
- Human approval for financial/operational actions.
- Notifications and scheduled reports only after provider configuration and tests.

### Phase 5 — Enterprise expansion
- Multi-mandal/warehouse/branch isolation, supplier and retailer portals, HR, document vault, integrations, mobile/PWA, security hardening and disaster recovery.

## Initial core data model

All business-owned records carry `businessId`, `createdAt`, `updatedAt`, and where applicable `createdBy`, `status`, and audit history.

- Business: legal/display identity, base currency, timezone, settings.
- User: email, password hash, active state, session metadata.
- Membership: businessId, userId, role, permissions.
- Mandal / Village: businessId, names, parent references, active state.
- Retailer: businessId, shop identity/category, contact channels, village/mandal, consent metadata, segment, status, notes.
- RetailerActivity: retailerId, type, timestamp, summary, nextFollowUpAt, actor.
- Supplier: businessId, identity, contact, location, verification status, terms (unknown unless evidenced).
- Product: businessId, SKU, name, brand, category, base unit, pack specification, tax classification (not assumed).
- SupplierQuotation: supplierId, productId, quoted price, quantity/MOQ, unit, validity, tax/freight inclusion, payment/delivery terms, source, collectedAt, verification status.
- Offer: businessId, product/offer lines, effective window, quantity tiers, input-cost snapshot, calculated outputs, approval state.
- Order / OrderLine: retailer, offer snapshot, quantities, agreed prices, payment method/status, order status, status history.
- AuditEvent: businessId, actor, action, entity type/id, timestamp, safe change summary.

## Financial calculation contract

For each offer, compute from explicit inputs only:
- Landed unit cost = supplier unit cost + allocated freight + handling + packaging + other entered per-unit costs (tax treatment must be explicit; do not silently double-count recoverable tax).
- Net selling price excludes tax only when tax treatment is known and configured.
- Contribution per unit = net selling price − variable unit costs − eligible variable commission.
- Contribution margin % = contribution / net selling price, when net selling price > 0.
- Break-even units = ceiling(fixed campaign costs / contribution per unit), only when contribution per unit > 0.
- Retailer savings = verified comparable retailer purchase price − offer price; otherwise show unavailable.
- Working capital check includes supplier advance/payment, procurement, transport/handling and timing of retailer collections. Unknown payment terms block a confident cash requirement.
- Mark results as incomplete when required costs or tax treatment are missing. Never display an unqualified “profitable” label.

## Feature registry status vocabulary

`planned`, `in_development`, `implemented`, `tested`, `blocked`.
A feature is not `tested` until its relevant automated tests pass. A page existing in the UI does not count as a completed workflow.

## Release acceptance gates

- Existing 12 modules still load and local data can be exported.
- Server starts with validated environment configuration and exposes health/readiness.
- Database connection errors fail visibly and safely.
- Every CRUD endpoint validates inputs, enforces business/role access, and emits audit events for sensitive changes.
- Financial calculation unit tests cover zero, missing, negative, boundary, quantity-tier and loss-making cases.
- No external action executes without approval.
- `npm run build`, backend tests, API integration tests and CI must pass before a release is called tested.
- Documentation lists actual implemented features, pending integrations and known limitations.
