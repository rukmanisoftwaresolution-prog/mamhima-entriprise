# GST Billing API

Base path `/api`. JSON unless stated. All endpoints except `POST /auth/login` and `POST /auth/forgot-password`
require `Authorization: Bearer <jwt>`. Interactive OpenAPI docs (`/swagger-ui.html`) are available only when
`SWAGGER_ENABLED=true`.

## Conventions

- **Errors**: `{ "message": string, "fieldErrors"?: { "<field>": "<message>" } }` with status 400 (validation/business rule),
  401 (not authenticated / bad token), 403 (role not allowed), 404, 409 (conflict, e.g. duplicate code), 429 (login throttled).
- **Pages**: `{ content: T[], page: number (0-based), size: number, totalElements: number, totalPages: number }`.
  Query params `page` (default 0) and `size` (default 20, max 100).
- **Dates** are ISO `yyyy-MM-dd`; timestamps are ISO-8601 instants. **Money** is a JSON number with 2 decimals;
  quantity has 3 decimals.
- **Roles**: `ADMIN`, `ACCOUNTANT`, `VIEWER`.

| Area | ADMIN | ACCOUNTANT | VIEWER |
| --- | --- | --- | --- |
| Customers, Products (read + write) | yes | yes | no |
| Invoices, payments (write) | yes | yes | no |
| Invoices, PDF, dashboard, reports, exports, companies (read) | yes | yes | yes |
| Cancel invoice, company settings, users, audit logs | yes | no | no |

## Auth

| Method & path | Body → Response |
| --- | --- |
| `POST /auth/login` | `{username, password}` → `{token, username, fullName, role, expiresAt}` |
| `POST /auth/logout` | invalidates every token of the caller → 204 |
| `GET /auth/me` | → `{username, fullName, role}` |
| `POST /auth/change-password` | `{currentPassword, newPassword}` (12–72 chars) → 204; old tokens invalidated, client must sign in again |
| `POST /auth/forgot-password` | `{username}` → always 202. Flags the account so an administrator sees a reset request; the administrator then sets a new password |

## Users (ADMIN)

`UserResponse = {id, username, fullName, email, role, enabled, passwordResetRequested}`

- `GET /users` → `UserResponse[]`
- `POST /users` `{username, fullName, email?, password (12–72), role}` → 201 `UserResponse`
- `PUT /users/{id}` `{fullName, email?, role, enabled}` → `UserResponse` (the last enabled admin cannot be demoted/disabled)
- `POST /users/{id}/reset-password` `{newPassword}` → 204 (clears the reset request, invalidates tokens)

## Customers (ADMIN, ACCOUNTANT)

```
Address  = { line?, city?, district?, state?, pinCode? }
Customer = { id?, customerName*, companyName?, customerCode*, gstNumber?, panNumber?, contactPerson?,
             mobileNumber?, alternateMobileNumber?, email?, billingAddress: Address, shippingAddress: Address,
             creditLimit* (>=0), creditDays* (>=0), openingBalance* }
```

Validation: GSTIN `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$`, PAN `^[A-Z]{5}[0-9]{4}[A-Z]$`,
mobile 10 digits, PIN 6 digits (all optional but validated when present). `customerCode` is unique (409).

- `GET /customers?q=&page=&size=` (q matches name, company, code, GSTIN, mobile) → `Page<Customer>`
- `GET /customers/{id}` → `Customer`
- `GET /customers/{id}/profile` → `{customer, invoiceCount, totalInvoiced, totalReceived, outstanding, recentInvoices: InvoiceSummary[]}`
  (`outstanding = openingBalance + Σ balance of non-cancelled invoices`)
- `POST /customers`, `PUT /customers/{id}` → `Customer`; `DELETE /customers/{id}` → 204 (409 if invoices exist)

## Products (ADMIN, ACCOUNTANT)

`Product = {id?, productName*, productCode*, hsnSacCode?, description?, unit*, gstRate* (0–100), defaultRate* (>=0)}`

- `GET /products?q=&page=&size=` → `Page<Product>`; `GET /products/{id}`
- `POST /products`, `PUT /products/{id}`, `DELETE /products/{id}` (code unique → 409)

## Companies (read: any role, write: ADMIN)

```
Company = { id, companyName*, gstin*, pan?, address*, state*, stateCode* (2 digits, e.g. "21"), mobile?, email?, website?,
            bankName?, branchName?, accountNumber?, ifscCode?, upiId?, terms?, active,
            logoDataUrl?, signatureDataUrl? }   // data URLs are read-only
```

- `GET /companies` → `Company[]`; `GET /companies/{id}`
- `POST /companies`, `PUT /companies/{id}` → `Company` (several companies are supported; invoice numbers are per company)
- `POST /companies/{id}/logo` and `/signature`: `multipart/form-data` field `file` (PNG or JPEG, max 512 KB) → `Company`
- `DELETE /companies/{id}/logo` and `/signature` → `Company`

## Invoices

```
Party = { name*, gstin?, address?, state?, contact? }
InvoiceItemRequest = { description*, hsnSac?, quantity* (>0, 3dp), unit*, rate* (>=0), discountPercent* (0–100), gstRate* (0–100) }
InvoiceRequest = { companyId*, customerId*, invoiceDate*, dueDate?, placeOfSupply* ("Odisha (21)"), reverseCharge (bool),
                   vehicleNumber?, poNumber?, challanNumber?, billTo: Party*, shipTo: Party*, notes?, items: InvoiceItemRequest[1..100] }
```

`billTo`/`shipTo` are snapshots (the UI pre-fills them from the customer: GSTIN, address, contact) and stay editable.
`placeOfSupply` must end with the 2-digit state code in brackets. If that code equals the company `stateCode` the supply is
**intra-state** (CGST + SGST, each half the GST rate), otherwise **inter-state** (IGST).

### Calculation (server is authoritative; all roundings HALF_UP to 2 dp)

```
gross          = round(quantity × rate)
discountAmount = round(gross × discountPercent / 100)
taxable        = gross − discountAmount                      ("net amount")
intra-state:  cgstRate = sgstRate = gstRate / 2, igstRate = 0
inter-state:  igstRate = gstRate, cgstRate = sgstRate = 0
cgstAmount = round(taxable × cgstRate / 100); sgstAmount likewise; igstAmount = round(taxable × igstRate / 100)
lineTotal  = taxable + cgstAmount + sgstAmount + igstAmount
subtotal   = Σ lineTotal;  grandTotal = round(subtotal) to the nearest rupee;  roundOff = grandTotal − subtotal
```

Example: 88 kg × 350 = 30,800 taxable; 5 % GST → CGST 770 + SGST 770 → 32,340. 130 × 350 = 45,500 → 47,775.
`amountInWords` uses the Indian system, e.g. `Forty Seven Thousand Seven Hundred Seventy Five Only`.

```
InvoiceItem = { id, lineNo, description, hsnSac, quantity, unit, rate, discountPercent, grossAmount, discountAmount, taxableAmount,
                gstRate, cgstRate, cgstAmount, sgstRate, sgstAmount, igstRate, igstAmount, totalAmount }
TaxSummaryRow = { gstRate, quantity, taxableAmount, cgstAmount, sgstAmount, igstAmount, totalTax }
Invoice = { id, invoiceNumber ("INV-2026-000001"), financialYear ("2026-27"), companyId, companyName, customerId, customerName,
            invoiceDate, dueDate, placeOfSupply, interState, reverseCharge, vehicleNumber, poNumber, challanNumber,
            billTo, shipTo, notes, items: InvoiceItem[], taxSummary: TaxSummaryRow[],
            totalGross, totalDiscount, totalTaxable, totalCgst, totalSgst, totalIgst, totalTax, roundOff, grandTotal,
            amountInWords, amountPaid, balanceAmount, status: "PENDING"|"PARTIAL_PAID"|"PAID"|"CANCELLED", createdAt, payments: Payment[] }
InvoiceSummary = { id, invoiceNumber, invoiceDate, dueDate, customerName, customerGstin, vehicleNumber, grandTotal,
                   amountPaid, balanceAmount, status, companyName }
```

Invoice numbers follow `INV-YYYY-NNNNNN` where `YYYY` is the **starting year of the Indian financial year (1 April – 31 March)**
of the invoice date, sequenced per company (e.g. 15 Jan 2027 → `INV-2026-…`). Numbers are allocated transactionally and never reused.

- `GET /invoices` — filters `invoiceNumber, customerName, gstNumber, vehicleNumber` (contains, case-insensitive), `from`, `to`
  (invoice date), `status`, `companyId`, `page`, `size`; newest first → `Page<InvoiceSummary>` (all roles)
- `GET /invoices/{id}` → `Invoice` (all roles)
- `POST /invoices` → 201 `Invoice` (ADMIN, ACCOUNTANT); `PUT /invoices/{id}` → `Invoice` (only while no payments are recorded and not cancelled)
- `POST /invoices/{id}/cancel` → `Invoice` (ADMIN; only without payments)
- `GET /invoices/{id}/pdf?copy=ORIGINAL|DUPLICATE|TRIPLICATE` → `application/pdf` (inline; all roles)

## Payments

`Payment = {id, invoiceId, invoiceNumber, customerName, paymentDate, amount, balanceAfter, mode, utrNumber, chequeNumber, remarks, createdBy}`;
`mode ∈ CASH, UPI, IMPS, NEFT, RTGS, CHEQUE`.

- `GET /invoices/{id}/payments` → `Payment[]`
- `POST /invoices/{id}/payments` `{paymentDate*, amount* (>0, ≤ balance), mode*, utrNumber?, chequeNumber?, remarks?}` → 201 `Payment`
  (UTR required for UPI/IMPS/NEFT/RTGS; cheque number required for CHEQUE). Invoice status becomes `PARTIAL_PAID` or `PAID`.
- `DELETE /payments/{id}` → 204 (ADMIN, ACCOUNTANT); invoice status is recomputed.

## Dashboard (all roles)

`GET /dashboard` →
```
{ todayRevenue, monthlyRevenue, totalRevenue, totalInvoiceAmount, totalReceived, outstandingAmount, gstLiability /* tax on invoices dated this month */,
  monthlyRevenueTrend: [{label:"2026-04", revenue}] /* last 12 months */,
  customerRevenueTrend: [{customerName, revenue}] /* top 10 */,
  paymentStatusTrend: [{label:"2026-04", pending, partialPaid, paid}] /* invoice counts, last 12 months */ }
```
Cancelled invoices are excluded everywhere.

## Reports (all roles)

`GET /reports/{type}?from=&to=&period=&customerId=&status=` where `type ∈ sales, customer-revenue, outstanding, gst, invoice-register, payment-register`.
`period ∈ DAILY, WEEKLY, MONTHLY, YEARLY` applies to `sales` (default MONTHLY). `from`/`to` default to the current financial year.

```
ReportTable = { title, columns: [{key, label, type: "text"|"number"|"money"|"date"}], rows: [{<key>: value}], totals: {<key>: value} | null }
```

`GET /reports/{type}/export?format=xlsx|pdf&<same filters>` → file download (`sales`, `payment-register`, `gst`, `outstanding` are the
required exports; every type is exportable).

## Audit logs (ADMIN)

`GET /audit-logs?q=&page=&size=` → `Page<{id, timestamp, username, action, entityType, entityId, details}>`.
Create/update/delete operations, logins (success/failure), password changes/resets, payments and PDF generation are recorded.
