# FounderOS Phase 1 API reference

Base URL: `http://localhost:5000/api` in local development.

All authenticated endpoints require:
`Authorization: Bearer <accessToken>`

## Health

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | API process health |
| GET | `/ready` | MongoDB readiness; returns 503 until connected |

## Authentication

| Method | Path | Required fields |
|---|---|---|
| POST | `/auth/register` | `name`, `email`, `password` (12+ chars), `businessName` |
| POST | `/auth/login` | `email`, `password` |

The response includes a short-lived access token, user, workspace and role. Refresh tokens, email verification, password reset, MFA and account recovery are not implemented.

## Retailer CRM

| Method | Path | Role |
|---|---|---|
| GET | `/retailers?q=&page=1&limit=25&status=active` | Any active workspace member |
| POST | `/retailers` | Owner, admin, manager, sales |
| PATCH | `/retailers/:id` | Owner, admin, manager, sales |
| DELETE | `/retailers/:id` | Owner, admin |

Retailer contact fields are optional. Contact permission is false by default. Record how and when permission was captured before contacting a retailer for marketing or follow-ups.

## Suppliers

| Method | Path | Role |
|---|---|---|
| GET | `/suppliers?q=&page=1&limit=25&status=active` | Any active workspace member |
| POST | `/suppliers` | Owner, admin, manager |
| PATCH | `/suppliers/:id` | Owner, admin, manager |
| DELETE | `/suppliers/:id` | Owner, admin |

Supplier verification is a workspace record; it does not mean FounderOS independently certifies the supplier.

## Product catalogue

| Method | Path | Role |
|---|---|---|
| GET | `/products?q=&page=1&limit=25&status=active` | Any active workspace member |
| POST | `/products` | Owner, admin, manager |
| PATCH | `/products/:id` | Owner, admin, manager |
| DELETE | `/products/:id` | Owner, admin |

Archive is a soft delete. Records are scoped to the authenticated business workspace.

## Supplier quotations

| Method | Path | Role |
|---|---|---|
| GET | `/supplier-quotations` | Any active workspace member |
| POST | `/supplier-quotations` | Owner, admin, manager |

A quotation requires supplier, product, unit price, quantity, unit, source description and collection date. New quotations are saved as `unverified`. No supplier price is created automatically.

## Offer calculation preview

| Method | Path | Role |
|---|---|---|
| POST | `/offers/calculate` | Any active workspace member |

The endpoint computes a preview from the supplied assumptions. It does not save or approve a commercial offer and does not verify supplier quotes or tax treatment. Missing tax basis or MOQ problems are returned as warnings. A negative or zero contribution has no break-even quantity.

## Common response shapes

Success:
```json
{ "data": { } }
```

Validation error:
```json
{ "error": { "code": "VALIDATION_ERROR", "details": { } } }
```

All endpoints enforce active membership in the token's business workspace. Mutating retailer, supplier, product and quotation records writes an audit event.


## Purchase orders and goods receipt

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/purchase-orders?status=draft&page=1&limit=25` | Any active workspace member | List purchase orders |
| POST | `/purchase-orders` | Owner, admin, manager | Create a draft PO from active workspace supplier/products |
| POST | `/purchase-orders/:id/place` | Owner, admin, manager | Move a draft PO to placed |
| POST | `/purchase-orders/:id/receipts` | Owner, admin, manager | Record a partial/full goods receipt and update stock |

Create PO body example:
```json
{
  "poNumber": "PO-2026-0001",
  "supplierId": "24-character MongoDB id",
  "expectedDeliveryDate": "2027-01-10T00:00:00.000Z",
  "lines": [
    { "productId": "24-character MongoDB id", "quantity": 20, "unit": "case", "unitCost": 450 }
  ]
}
```

Place is an internal workflow state; it does not email the supplier or initiate payment. Goods receipt accepts `receiptNumber`, optional `warehouseCode` (default `MAIN`), and lines containing `purchaseOrderLineId` plus `quantityReceived`. Over-receipt and duplicate receipt numbers are rejected. Partial receipts keep the PO open; fully received POs move to `received`.

Goods receipt updates on-hand stock and weighted average unit cost. Inventory is read at `GET /inventory?q=term`. The receipt write uses a MongoDB transaction; configure MongoDB as a replica set (including a single-node local replica set) before using receipt posting. This workflow does not record supplier invoices, tax liability, accounts payable, or payments.


## Retailer sales orders

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/sales-orders?status=pending_approval&page=1&limit=25` | Any active workspace member | List orders |
| POST | `/sales-orders` | Owner, admin, manager, sales | Create a draft order for an active retailer |
| POST | `/sales-orders/:id/submit` | Owner, admin, manager, sales | Submit a draft for approval |
| POST | `/sales-orders/:id/approve` | Owner, admin, manager | Approve and reserve stock |
| POST | `/sales-orders/:id/reject` | Owner, admin, manager | Reject a pending order with a reason |
| POST | `/sales-orders/:id/fulfill` | Owner, admin, manager | Deduct reserved stock and mark fulfilled |
| POST | `/sales-orders/:id/cancel` | Owner, admin, manager | Cancel draft/pending/approved order and release reservation |

Create body example:
```json
{
  "orderNumber": "SO-2026-0001",
  "retailerId": "24-character MongoDB id",
  "lines": [
    { "productId": "24-character MongoDB id", "quantity": 5, "unit": "case", "unitPrice": 520 }
  ]
}
```

The workflow is draft → pending approval → approved → fulfilled. A pending order can be rejected; draft, pending and approved orders can be cancelled. Approval checks available stock and reserves it from the `MAIN` warehouse inside a MongoDB transaction. Fulfilment deducts on-hand stock and releases the reservation. Cancellation of an approved order releases its reservation without deducting on-hand stock. Approval/fulfilment/cancellation and their audit events are transactional.

The order stores user-entered selling prices and computes line totals/subtotal; no tax, discount, freight, credit limit or margin calculation is inferred. This is not an invoice, delivery proof, accounts receivable entry or payment receipt. Configure MongoDB as a replica set before using transactional order actions.


## Cashbook (manual entries only)

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/cashbook?page=1&limit=25&direction=expense&from=2026-12-01&to=2026-12-31` | Any active workspace member | List manual cashbook entries |
| GET | `/cashbook/summary?from=2026-12-01&to=2026-12-31` | Any active workspace member | Sum income, expenses and net |
| POST | `/cashbook` | Owner, admin, manager | Record a manual income or expense |
| POST | `/cashbook/:id/reverse` | Owner, admin, manager | Add an opposite compensating entry |

Amounts are integer INR paise (₹1 = 100 paise); clients must not send floating-point rupee amounts. The original entry is immutable. Corrections create a single linked reversal entry; the unique index prevents reversing the same original twice. Cashbook entries are tenant-scoped and audited.

This is an operational cashbook, not double-entry accounting. Manual income/expense entries are not invoices, customer receipts, supplier payments, receivables, payables, bank reconciliations, GST records or verified bank balances. Do not treat sales fulfilment or goods receipt as money movement. Invoice and payment allocation workflows remain unimplemented.


## Finance dashboard UI

The Cloud Operations screen includes a Finance & Cashbook tab backed by the manual cashbook endpoints. It displays recorded income, expenses, net cashbook movement and recent entries. Amounts are shown in INR while the API stores integer paise. This screen does not represent a complete accounting ledger or bank reconciliation.

## Browser voice input

Text and notes fields in the local-first forms and cloud operations screens provide a user-initiated microphone dictation control where browser speech recognition is supported. The transcript is inserted into the field for review; the user must still save the form. The app does not persist or upload raw microphone audio. Browser microphone permission and a supported browser are required.


## Retailer invoices

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/invoices?page=1&limit=25` | Any active workspace member | List issued invoice snapshots |
| POST | `/invoices/from-sales-order/:salesOrderId` | Owner, admin, manager | Issue one invoice from a fulfilled sales order |

Issue request example:
```json
{
  "invoiceNumber": "INV-2027-0001",
  "taxTreatment": "not_assessed",
  "dueDate": "2027-01-31T00:00:00.000Z",
  "notes": "Payment terms only when confirmed"
}
```

Tax treatment is mandatory and must be one of `not_assessed`, `no_tax`, or `manual_tax_amount`. When using `manual_tax_amount`, supply `taxAmountPaise` as a positive safe integer. No GST rate is inferred. `not_assessed` is explicitly not a statutory tax invoice; confirm applicable legal and tax requirements with a qualified accountant before real-world use.

An invoice can be issued only for a fulfilled sales order in the active workspace. A unique workspace/order index prevents a second invoice for the same order; invoice numbers are unique per workspace. The invoice captures a retailer and sales-line snapshot so later CRM/product edits do not rewrite the issued document. Monetary values are stored as integer INR paise. Invoice creation and its audit event are transactional and therefore require MongoDB replica-set transactions.

Invoices are immutable after issue in this increment. There is no void/credit-note workflow, customer collection/payment allocation, outstanding balance, PDF/e-invoice generation or GST filing integration yet. Issuing an invoice does not mean the retailer has paid.


## Retailer research and voice recordings

Retailer create/update payloads may also include `visitDate`, `productsObserved`, `observedPrices`, `estimatedDemand`, `competitorNotes`, `creditTermsObserved`, `nextFollowUpDate`, and `researchNotes`. Dates are ISO-compatible date values or null. These fields store observations as entered; demand and competitor claims are not independently verified.

- `GET /api/retailers/:id/voice-memos` — list recording metadata for an active retailer in the authenticated workspace.
- `POST /api/retailers/:id/voice-memos` — upload raw audio bytes with an audio content type (`audio/webm`, `audio/ogg`, `audio/mp4`, or `audio/wav`); maximum 5 MB per recording.
- `GET /api/retailers/:id/voice-memos/:memoId` — retrieve an authenticated recording as base64 JSON for playback.

All endpoints require an authenticated active workspace. Upload is restricted to owner/admin/manager/sales roles, requires the retailer's explicit voiceRecordingConsent confirmation, and writes an audit event. The audio is stored in MongoDB in the workspace-scoped `RetailerVoiceMemo` collection. Protect database backups and retention accordingly. Microphone capture requires browser permission and HTTPS or localhost.
