# GST Billing & Invoice Management

Java 17 / Spring Boot 3 API + React 18 / TypeScript / Material UI front end on PostgreSQL.

## Features

- **Auth & roles** — JWT login/logout, change password, administrator-managed password reset (forgot-password requests are
  flagged for an admin), login throttling. Roles: Admin, Accountant, Viewer (see the matrix in [docs/API.md](docs/API.md)).
- **Customers** (with separate billing/shipping addresses, profile screen), **Products**, **Company settings**
  (several companies, logo, bank/UPI details, signature image).
- **Invoices** — automatic `INV-YYYY-NNNNNN` numbers (YYYY = start year of the Indian financial year, per company),
  traditional GST items grid, CGST/SGST vs IGST from place of supply, discounts, round-off, tax summary, amount in words.
- **Payments** — partial/full payments (Cash, UPI, IMPS, NEFT, RTGS, Cheque), UTR/cheque rules, automatic status.
- **PDF invoice** — Original/Duplicate/Triplicate watermark, bank details, UPI QR for the balance, signature areas;
  preview, download and print from the invoice screen.
- **Dashboard & reports** — revenue cards and charts; sales (daily/weekly/monthly/yearly), customer revenue, outstanding,
  GST, invoice register, payment register; Excel and PDF export; invoice search by number, customer, GSTIN, vehicle, dates, status.
- **Audit log** of business actions (admin page).

## Layout

```
backend/    Spring Boot API (Maven wrapper included)
frontend/   React app (Vite)
docs/       API.md, DEPLOYMENT.md, schema.sql (reference DDL)
scripts/    run-backend.ps1, run-frontend.ps1 (local development, Windows)
docker-compose.yml, .env.example
```

## Run locally

Requirements: Java 17, Node 20, PostgreSQL with an empty schema for the app.

1. `CREATE SCHEMA gst_billing;` in your database (Hibernate creates the tables with `ddl-auto=update`).
2. Copy `.env.example` to `.env.local` and fill in `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, the bootstrap
   admin and, if port 8080 is taken, `PORT`. `.env.local` is git-ignored.
3. `powershell -File scripts\run-backend.ps1` — API (default port 8080; Swagger UI at `/swagger-ui.html` when `SWAGGER_ENABLED=true`).
4. `powershell -File scripts\run-frontend.ps1` — web app at http://localhost:5173 (proxies `/api` to the backend port in `.env.local`).

## Tests

```
cd backend  && mvnw.cmd test      # unit + integration tests (H2 in PostgreSQL mode)
cd frontend && npm test && npm run build
```

Backend integration tests run the full flow over HTTP (security, invoices, payments, PDF, exports, reports) against H2, not
PostgreSQL; the application itself was also run against PostgreSQL 18.

## Documentation

- [API reference](docs/API.md) · [Deployment guide](docs/DEPLOYMENT.md) · [Database schema](docs/schema.sql)

## Known limitations

- Docker files are provided but were not built or run where this was developed.
- PDFs use built-in Latin fonts: non-Latin names (e.g. Odia/Hindi script) will not render, and the rupee sign is printed as "Rs.".
- Password reset is manual by an administrator (no email); the login throttle is per server instance.
- No GST e-invoice (IRP) or e-way bill integration; the PDF QR is a UPI payment QR, not a GST e-invoice QR.
- Invoices cannot be deleted, only cancelled (numbers are never reused). Editing is blocked once payments exist.
- Reports and dashboard aggregate in application memory over the selected range, which suits a small/medium business.
