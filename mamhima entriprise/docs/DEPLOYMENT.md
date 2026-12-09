# Production deployment guide

The system is three parts: a React single-page app (static files served by nginx), a stateless Spring Boot API,
and PostgreSQL. Everything below was prepared for Docker; the Docker images and `docker-compose.yml` have **not been built
or run on the development machine** (Docker was not available there), so do a trial deployment first.

## 1. Prerequisites

- A Linux server (or any Docker host) with Docker Engine 24+ and the Compose plugin.
- A DNS name and a TLS certificate. Terminate HTTPS in front of the `frontend` container (Caddy, Traefik, nginx,
  a cloud load balancer). The app must only be reachable over HTTPS because it carries JWTs.
- PostgreSQL 14+ (the bundled `db` service uses 16). To reuse an **existing** PostgreSQL server, delete the `db` service
  from `docker-compose.yml` and set `DB_URL` accordingly.

## 2. Database

The API creates and updates its tables with Hibernate (`spring.jpa.hibernate.ddl-auto=update`; Flyway is not used).
It never creates the schema itself, so create a dedicated one first and grant the application role rights on it:

```sql
CREATE SCHEMA gst_billing;
-- for a dedicated, least-privilege role:
CREATE ROLE billing_app LOGIN PASSWORD '<strong password>';
GRANT USAGE, CREATE ON SCHEMA gst_billing TO billing_app;
ALTER ROLE billing_app SET search_path = gst_billing;
```

The bundled compose file runs `docker/initdb/01-schema.sql` on first start of a fresh database volume.
[schema.sql](./schema.sql) is a reference export of the tables Hibernate creates (users, roles, customers,
customer_addresses, products, company_settings, invoices, invoice_items, payments, invoice_sequence, audit_logs).

> `ddl-auto=update` adds missing tables and columns but never drops or retypes anything. Review the generated changes
> before upgrading a production system, and always take a backup first.

## 3. Configure

Copy `.env.example` to `.env` and set at least:

| Variable | Notes |
| --- | --- |
| `DB_USERNAME`, `DB_PASSWORD`, `POSTGRES_DB` | Database credentials |
| `JWT_SECRET` | 32+ random characters (`openssl rand -base64 48`). Changing it signs everyone out |
| `CORS_ORIGIN` | Public URL of the site. The bundled nginx proxies `/api`, so the browser stays same-origin |
| `BOOTSTRAP_ADMIN_USERNAME`, `BOOTSTRAP_ADMIN_PASSWORD` | Creates the first administrator only when there are no users. Use 12–72 characters; **remove both after the first start** |
| `SWAGGER_ENABLED` | Keep `false` in production |

Never commit `.env`. Prefer a secret manager or orchestrator secrets where available.

## 4. Start

```bash
docker compose up -d --build
docker compose ps          # all services should become healthy
docker compose logs -f backend
```

Open the site, sign in with the bootstrap administrator, then:

1. **Company Settings** — enter company, GSTIN, state and state code, bank/UPI details, terms, logo and signature.
   Add the second company here when needed; invoice numbers are sequenced per company.
2. **Users** — create Accountant/Viewer accounts and change the administrator's password.

## 5. Operations

- **Health**: `GET /actuator/health` on the backend (not exposed through nginx).
- **Backups**: schedule `pg_dump -Fc -n gst_billing` daily and test restores regularly. Invoices are legal records.
- **Invoice numbers** are `INV-<financial year start>-NNNNNN`, per company (for example 15 Jan 2027 → `INV-2026-…`).
  Cancelled invoices keep their number; do not delete rows from `invoices`.
- **Password resets** are administrator-managed: a user's "Forgot password?" request flags the account on the Users page;
  an administrator sets a new password and shares it through a secure channel.
- **Logs** contain no passwords or tokens; business actions are recorded in the `audit_logs` table (Audit Logs page).
- **Scaling**: the API is stateless except for the in-memory login throttle (per instance). For multiple replicas,
  put a shared rate limiter (reverse proxy) in front.
- **Upgrades**: `git pull && docker compose up -d --build`. Take a backup before every upgrade.

## 6. Security checklist

- HTTPS only; HSTS at the TLS terminator.
- Unique, random `JWT_SECRET`; strong database password; the database port is not published by compose.
- Bootstrap admin variables removed after first start; default accounts changed.
- Firewall: only 80/443 open to the internet.
- Restrict who can read database backups: they contain customer data.
- Tokens expire after 60 minutes (`JWT_TTL_MINUTES`); logging out or changing/resetting a password revokes all of a user's tokens.
