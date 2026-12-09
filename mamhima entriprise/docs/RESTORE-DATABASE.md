# Create the Mahima_Enterprise_dev database on another machine

This guide copies the billing database (all tables and data in the `gst_billing` schema) to a new
PostgreSQL server using two scripts in `scripts\`:

| Script | Purpose |
|---|---|
| `export-database.ps1` | Makes a dump file from an existing database (local or Neon). |
| `restore-database.ps1` | Creates a new database and restores a dump into it. |

The dump contains users (password hashes), customers and invoices. Treat it as confidential: it is
git-ignored (`backups/`, `*.dump`); copy it over a trusted channel and delete it when done.

## 1. Prerequisites on the new machine

- Windows PowerShell 5.1 or newer.
- PostgreSQL **18 or newer** installed and running (server plus `psql`, `pg_restore`). The scripts
  find the tools in `C:\Program Files\PostgreSQL\<version>\bin` or on `PATH`.
- A PostgreSQL user that may create databases (for example `postgres`).

## 2. Get a dump file

A ready dump of the current dev database is at `backups\Mahima_Enterprise_dev.dump`. To make a fresh one:

```powershell
# From the Neon database (use the direct, non-pooled host)
$env:PGPASSWORD = '<neon password>'
powershell -File scripts\export-database.ps1 -HostName <ep-xxxx>.neon.tech -User neondb_owner `
  -Database Mahima_Enterprise_dev -SslMode require -OutFile backups\Mahima_Enterprise_dev.dump

# From a local PostgreSQL
powershell -File scripts\export-database.ps1 -HostName localhost -Port 5432 -User postgres -Database postgres
```

Without `-OutFile` the dump goes to `backups\gst_billing-<timestamp>.dump`. If `PGPASSWORD` is not set the script asks for the password.

## 3. Copy files to the new machine

Copy the project (or just `scripts\restore-database.ps1`) and the `.dump` file.

## 4. Create the database and restore

```powershell
powershell -File scripts\restore-database.ps1 -DumpFile .\Mahima_Enterprise_dev.dump
```

Options (all optional): `-HostName localhost`, `-Port 5432`, `-User postgres`,
`-Database Mahima_Enterprise_dev`, `-Schema gst_billing`, `-SslMode prefer`, `-Force`.

- The script asks for the PostgreSQL password (or reads `PGPASSWORD`).
- It stops if the database already exists. Add `-Force` only if you want to **drop and recreate** it (all its data is lost).
- It restores everything in one transaction, so a failure leaves no half-filled tables.
- At the end it prints the row count of every table. For the current dev data this should be:
  `audit_logs, company_settings=1, customer_addresses=8, customers=4, invoice_items=16, invoice_sequence=2, invoices=13, payments=8, products=4, roles=3, users=3`
  (`audit_logs` grows as the application is used).

The database name is case-sensitive: always use `Mahima_Enterprise_dev` exactly, with the same capitals.

## 5. Point the application at it

Create `.env.local` from `.env.example` and set:

```text
DB_URL=jdbc:postgresql://localhost:5432/Mahima_Enterprise_dev
DB_USERNAME=postgres
DB_PASSWORD=<your PostgreSQL password>
DB_SCHEMA=gst_billing
JWT_SECRET=<32+ random characters>
PORT=8081
```

Adjust host and port if needed. Then start the app:

```powershell
powershell -File scripts\run-backend.ps1      # backend, "local" profile
powershell -File scripts\run-frontend.ps1     # frontend at http://127.0.0.1:5173
```

Sign in as `admin`. The password is the one stored in the restored data (the dev database's `admin` password,
the `BOOTSTRAP_ADMIN_PASSWORD` value from the source machine's `.env.local`). The bootstrap setting is ignored
once the users table has rows.

## Troubleshooting

| Message | Fix |
|---|---|
| `psql.exe not found` | Install PostgreSQL 18+ or add its `bin` folder to `PATH`. |
| `Cannot connect to the server` | Check the server is running and `-HostName`, `-Port`, `-User` and password are right. |
| `Could not create the database` | The user needs the `CREATEDB` privilege. |
| `Database ... already exists` | Choose another `-Database`, or use `-Force` to replace it. |
| `unsupported version in file header` / `pg_restore` errors | The new machine's PostgreSQL is older than 18. Upgrade it. |
| Login fails with "Invalid username or password" | You are using a different password than the restored `admin` one. |
