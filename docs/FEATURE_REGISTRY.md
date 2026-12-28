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
| Retailer research profile and editable shop detail page | Retailer CRM | implemented | Retailer CRUD, structured visit/research fields | Frontend build pending; API integration pending |
| Saved retailer audio recordings | Retailer CRM | implemented | Browser MediaRecorder, MongoDB, workspace auth, audit log | Manual microphone and API integration tests pending |
| Retailer sales order create/list/submit | Sales | implemented | Retailer, Product, workspace roles | API integration test pending |
| Sales order approval and stock reservation | Sales | implemented | Inventory, MongoDB transactions | Replica-set integration test pending |
| Sales order reject/cancel/fulfil | Sales | implemented | Inventory, audit events | Replica-set integration test pending |
| Cloud sales order form and order register | Client integration | implemented | Sales order API, retailer/product lists | Production build pending; browser workflow test pending |
| Purchase order draft/place/list API | Procurement | implemented | Supplier, Product, workspace roles | API integration test pending |
| Goods receipt and stock posting API | Inventory | implemented | Purchase order, MongoDB transactions | Replica-set integration test pending |
| Inventory on-hand and weighted-average cost | Inventory | implemented | Goods receipt, Product | Integration test pending |
| Inventory and warehouse | Inventory | planned | Product, purchase orders | Not started |
| Retailer invoice snapshots from fulfilled sales orders | Finance | implemented | Fulfilled sales orders, retailer snapshot, paise totals, audit and transaction | Unit tests passed in CI; API integration pending |\n| Invoice register and issue UI | Client integration | implemented | Invoice API, fulfilled order list | Frontend build pending; browser workflow pending |\n| Customer collections and invoice payment allocation | Finance | planned | Invoice, receipt and allocation models | Not started |
| Manual cashbook entries and summary | Finance | implemented | Workspace, immutable paise ledger | Unit tests added; API integration pending |
| Cashbook reversal entries | Finance | implemented | Cashbook immutable history, unique reversal index | Unit tests added; replica-set/API integration pending |
| Logistics and delivery proof | Logistics | planned | Orders, vehicles, routes | Not started |
| Real AI Business Mentor | AI | planned | Authorized data retrieval, evidence | Not started |
| Cloud sync and external portals | Platform | planned | Auth, tenant isolation, hosting | Not started |

No feature is labelled tested until the relevant automated tests pass.


## Phase 4 finance roadmap (incremental delivery)

| Capability | Status | Scope / boundary |
|---|---|---|
| Finance dashboard and manual cashbook | implemented | Live cashbook totals and entry register; manual entries only, not reconciled bank balances |
| Retailer invoices | planned | Immutable invoice generated from fulfilled sales orders; tax treatment must be explicitly entered |
| Customer collections | planned | Partial/full receipts allocated to invoices with duplicate-allocation protection |
| Supplier bills | planned | Supplier bill capture linked to received purchase-order quantities; no inferred tax |
| Supplier payments | planned | Payment allocation against supplier bills and outstanding payable balances |
| Operating expenses | planned | Categorised expense records with source evidence and cash/bank account reference |
| Cash and bank accounts | planned | Account register and user-entered opening/statement balances; no bank sync assumed |
| Profit & Loss, working capital and cashflow reports | planned | Derived only from posted invoices, bills, collections, payments and explicit cost assumptions |

## Voice input

| Feature | Module | Status | Boundary |
|---|---|---|---|
| Browser voice-to-text input | Local forms and cloud operations | implemented | Microphone is started by the user; transcript is inserted into editable fields and must be reviewed before saving. Requires browser speech-recognition support and microphone permission. Raw audio is not stored by this feature. |
| Actual audio recording and playback | Retailer shop profile | implemented | Explicit Record / Stop & Save; MediaRecorder audio stored in the active MongoDB workspace (5 MB per recording); authenticated playback; microphone permission and HTTPS or localhost required. |

The remaining Phase 4 finance capabilities are deliberately not marked implemented until their data models, immutable posting rules, API permissions, audit trail, tests and UI are delivered.

## Retailer research profile and audio

Retailer records now support visit date, observed products, observed prices, demand discussed, competitor observations, credit/payment terms, next follow-up date and extended research notes. The retailer register opens a dedicated shop profile; profile details can be edited without creating a duplicate shop. Empty values remain explicitly unrecorded.

Voice notes are actual audio files, not speech-to-text. A user starts and stops recording, then the browser uploads the audio to the authenticated retailer profile. Recordings are workspace-scoped, limited to 5 MB each, listed with timestamps and playable from the profile. Saving requires explicit confirmation that recorded people have been informed and consented. Browser microphone access requires permission and a secure context (HTTPS or localhost). These recordings are stored in MongoDB; database backups and retention policy must include the audio collection. No transcription is generated automatically.

Mobile layout uses a single-column profile/edit flow, stacked controls, responsive cards and horizontally scrollable data tables. Existing local-first data is not migrated or overwritten.
