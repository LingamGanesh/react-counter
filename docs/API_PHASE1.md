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
