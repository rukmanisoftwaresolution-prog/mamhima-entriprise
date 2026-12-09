<#
  Creates a new PostgreSQL database (default: Mahima_Enterprise_dev) and restores a dump made by
  scripts\export-database.ps1 into it, then compares table row counts.

  Usage:
    powershell -File scripts\restore-database.ps1 -DumpFile .\gst_billing-20261209-170000.dump
    powershell -File scripts\restore-database.ps1 -DumpFile .\file.dump -Port 5433 -Database Mahima_Enterprise_dev -Force

  The password is read from $env:PGPASSWORD, otherwise you are prompted for it.
  The database must not exist unless -Force is given (then it is dropped and recreated - all its data is lost).
#>
param(
    [Parameter(Mandatory)][string]$DumpFile,
    [string]$HostName = 'localhost',
    [int]$Port = 5432,
    [string]$User = 'postgres',
    [string]$Database = 'Mahima_Enterprise_dev',
    [string]$Schema = 'gst_billing',
    [string]$SslMode = 'prefer',
    [switch]$Force
)

$ErrorActionPreference = 'Stop'

function Find-PgTool([string]$name) {
    $cmd = Get-Command "$name.exe" -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $found = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\$name.exe" -ErrorAction SilentlyContinue |
        Sort-Object { [int](($_.FullName -split '\\')[3]) } | Select-Object -Last 1
    if ($found) { return $found.FullName }
    throw "$name.exe not found. Install PostgreSQL 18 or newer, or add its bin folder to PATH."
}

function Quote-Ident([string]$name) { '"' + $name.Replace('"', '""') + '"' }
function Quote-Literal([string]$value) { "'" + $value.Replace("'", "''") + "'" }

if (-not (Test-Path $DumpFile)) { throw "Dump file not found: $DumpFile" }
$DumpFile = (Resolve-Path $DumpFile).Path
$psql = Find-PgTool 'psql'
$pgRestore = Find-PgTool 'pg_restore'

if (-not $env:PGPASSWORD) {
    $secure = Read-Host "Password for $User@$HostName" -AsSecureString
    $env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
}

# Environment variables keep the database name case-sensitive (no shell quoting involved).
$env:PGHOST = $HostName; $env:PGPORT = "$Port"; $env:PGUSER = $User; $env:PGSSLMODE = $SslMode
$env:PGDATABASE = 'postgres'

$exists = (& $psql -At -c "select 1 from pg_database where datname = $(Quote-Literal $Database)")
if ($LASTEXITCODE -ne 0) { throw 'Cannot connect to the server. Check host, port, user and password.' }

if ($exists -eq '1') {
    if (-not $Force) { throw "Database '$Database' already exists. Use a different -Database, or -Force to drop and recreate it." }
    "DROP DATABASE $(Quote-Ident $Database) WITH (FORCE);" | & $psql -v ON_ERROR_STOP=1
    if ($LASTEXITCODE -ne 0) { throw 'Could not drop the existing database.' }
}

"CREATE DATABASE $(Quote-Ident $Database);" | & $psql -v ON_ERROR_STOP=1
if ($LASTEXITCODE -ne 0) { throw 'Could not create the database. The user needs the CREATEDB privilege.' }

$env:PGDATABASE = $Database
# Restore through plain SQL so Neon-only column options (pg_attver) in dumps taken from Neon are dropped.
$sqlFile = Join-Path ([IO.Path]::GetTempPath()) ("restore-{0}.sql" -f [Guid]::NewGuid())
try {
    & $pgRestore --no-owner --no-privileges -f $sqlFile $DumpFile
    if ($LASTEXITCODE -ne 0) { throw "pg_restore could not read the dump (exit code $LASTEXITCODE)." }
    $cleanFile = "$sqlFile.clean"
    $writer = New-Object IO.StreamWriter($cleanFile, $false, (New-Object Text.UTF8Encoding($false)))
    try {
        foreach ($line in [IO.File]::ReadLines($sqlFile)) {
            if ($line -notmatch '^ALTER TABLE ONLY .+ ALTER COLUMN .+ SET \(pg_attver=\d+\);$') { $writer.WriteLine($line) }
        }
    } finally { $writer.Dispose() }
    & $psql -v ON_ERROR_STOP=1 --single-transaction -q -f $cleanFile | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Restore failed (exit code $LASTEXITCODE). The database '$Database' was left in place for inspection." }
} finally {
    Remove-Item $sqlFile, "$sqlFile.clean" -ErrorAction SilentlyContinue
}

$counts = @"
select string_agg(table_name || '=' || (xpath('/row/c/text()', query_to_xml('select count(*) as c from ' || quote_ident(table_schema) || '.' || quote_ident(table_name), false, true, '')))[1]::text, ', ' order by table_name)
from information_schema.tables where table_schema = $(Quote-Literal $Schema) and table_type = 'BASE TABLE'
"@
Write-Host "Restored tables (rows): $($counts | & $psql -At)" -ForegroundColor Green
Write-Host @"

Point the application at it (.env.local):
  DB_URL=jdbc:postgresql://${HostName}:${Port}/${Database}
  DB_USERNAME=$User
  DB_PASSWORD=<your password>
  DB_SCHEMA=$Schema
"@
