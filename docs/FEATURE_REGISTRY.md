# FounderOS Feature Registry

Status definitions: planned, in_development, implemented, tested, blocked.
"Implemented" means code exists. "Tested" requires relevant automated checks to pass.

| Feature | Module | Status | Dependencies | Test coverage |
|---|---|---|---|---|
| Existing 12 frontend modules | Core UI | tested | React/Vite/localStorage | Production build passed; full workflow test pending |
| Environment validation | Backend | tested | Node.js, Zod | Environment tests passed in CI |
| MongoDB connection/readiness | Backend | implemented | MongoDB URI | Live DB integration test pending |
| User registration/login | Authentication | implemented | MongoDB, JWT, bcrypt | API integration tests pending |
| Auth endpoint rate limit | Security | implemented | Express rate limit | Integration test pending |
| Active workspace membership guard | Security | implemented | Membership, Business | Integration test pending |
| Role-based mutation permissions | Security | implemented | JWT + membership role | Integration test pending |
| Business workspace and membership models | Multi-tenant foundation | implemented | MongoDB | Integration test pending |
| Audit event schema/writer | Audit | implemented | MongoDB | Integration test pending |
| Retailer CRUD API | Retailer CRM | implemented | Auth, workspace, MongoDB | Integration test pending |
| Supplier CRUD API | Supplier management | implemented | Auth, workspace, MongoDB | Integration test pending |
| Product catalogue CRUD API | Product catalogue | implemented | Auth, workspace, MongoDB | Integration test pending |
| Supplier quotation capture | Procurement | implemented | Supplier, Product, evidence metadata | Integration test pending |
| Offer calculation preview API | Pricing | tested | User-entered cost assumptions | Unit tests passed in CI |
| Offer persistence/approval workflow | Pricing | planned | Offer model, roles, audit | Not started |
| Frontend authentication/API connection | Client integration | implemented | API client, auth UX | Production build passed; auth workflow tests pending |
| Retailer/Supplier/Product frontend screens | Client integration | implemented | API client, forms | Production build passed; CRUD workflow tests pending |
| Retailer sales order create/list/submit | Sales | implemented | Retailer, Product, workspace roles | API integration test pending |
| Sales order approval and stock reservation | Sales | implemented | Inventory, MongoDB transactions | Replica-set integration test pending |
| Sales order reject/cancel/fulfil | Sales | implemented | Inventory, audit events | Replica-set integration test pending |
| Cloud sales order form and order register | Client integration | implemented | Sales order API, retailer/product lists | Production build pending; browser workflow test pending |
| Purchase order draft/place/list API | Procurement | implemented | Supplier, Product, workspace roles | API integration test pending |
| Goods receipt and stock posting API | Inventory | implemented | Purchase order, MongoDB transactions | Replica-set integration test pending |
| Inventory on-hand and weighted-average cost | Inventory | implemented | Goods receipt, Product | Integration test pending |
| Inventory and warehouse | Inventory | planned | Product, purchase orders | Not started |
| Receivables/payables and invoice payment allocation | Finance | planned | Orders, purchases, invoice and payment models | Not started |
| Manual cashbook entries and summary | Finance | implemented | Workspace, immutable paise ledger | Unit tests added; API integration pending |
| Cashbook reversal entries | Finance | implemented | Cashbook immutable history, unique reversal index | Unit tests added; replica-set/API integration pending |
| Logistics and delivery proof | Logistics | planned | Orders, vehicles, routes | Not started |
| Real AI Business Mentor | AI | planned | Authorized data retrieval, evidence | Not started |
| Cloud sync and external portals | Platform | planned | Auth, tenant isolation, hosting | Not started |

No feature is labelled tested until the relevant automated tests pass.
