# FounderOS Feature Registry

Status definitions: planned, in_development, implemented, tested, blocked.
"Implemented" means code exists. "Tested" requires passing automated tests for the feature.

| Feature | Module | Status | Dependencies | Required integration | Test coverage |
|---|---|---|---|---|---|
| Existing FounderOS 12 frontend modules | Core UI | implemented | Existing React/Vite app | None | Build status pending |
| Environment validation | Backend foundation | implemented | Node.js, Zod | Server environment | Automated tests added |
| MongoDB connection + readiness endpoint | Backend foundation | implemented | MongoDB URI | MongoDB instance | Connection smoke test pending |
| User registration and login | Authentication | implemented | User, Business, Membership models | MongoDB | API integration tests pending |
| Business workspace and membership schemas | Multi-tenant foundation | implemented | MongoDB | None | Model/API tests pending |
| Audit event schema and writer | Audit | implemented | MongoDB | None | Integration tests pending |
| Retailer CRUD API | Retailer CRM | implemented | Auth, business scope, MongoDB | Frontend integration pending | API integration tests pending |
| Supplier CRUD API | Supplier management | implemented | Auth, business scope, MongoDB | Frontend integration pending | API integration tests pending |
| Product catalogue CRUD API | Product catalogue | implemented | Auth, business scope, MongoDB | Frontend integration pending | API integration tests pending |
| Supplier quotation capture | Procurement | implemented | Supplier, Product | Evidence verification by user | API integration tests pending |
| Weekly offer calculation preview | Pricing engine | implemented | User-entered costs and tax treatment | None | Unit tests added |
| Offer persistence and approval workflow | Pricing engine | planned | Offer model, roles, audit | None | Not started |
| Pre-orders and order management | Sales operations | planned | Retailer, Offer, Product | Notifications later | Not started |
| Purchase orders and goods receipt | Procurement | planned | Supplier, quotations, orders | Supplier portal later | Not started |
| Inventory and warehouse | Inventory | planned | Product, purchase orders | Barcode support later | Not started |
| Receivables/payables and cashbook | Finance | planned | Orders, purchases, payment records | Bank integration optional | Not started |
| Logistics and delivery proof | Logistics | planned | Orders, vehicles, routes | Maps/GPS optional | Not started |
| Real AI Business Mentor | AI | planned | Authorized business data, evidence retrieval | Server-side AI provider credentials | Not started |
| Cloud sync and retailer/supplier portals | Platform | planned | Auth, APIs, tenant isolation | Hosting and notifications | Not started |

No feature is labelled tested until CI and relevant automated tests pass.
