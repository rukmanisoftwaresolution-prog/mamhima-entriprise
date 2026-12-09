<#
  Exports the billing schema (tables + data) of a PostgreSQL database to a custom-format dump file.
  The dump is confidential: it contains users (password hashes), customers and invoices. Never commit it.

  Usage (examples):
    # local PostgreSQL
    powershell -File scripts\export-database.ps1 -HostName localhost -Port 5433 -Database postgres

    # Neon (use the direct, non-pooled host and set -SslMode require)
    powershell -File scripts\export-database.ps1 -HostName <ep-xxxx>.neon.tech -User neondb_owner -Database Mahima_Enterprise_dev -SslMode require

  The password is read from $env:PGPASSWORD, otherwise you are prompted for it.
#>
param(
    [string]$HostName = 'localhost',
    [int]$Port = 5432,
    [string]$User = 'postgres',
    [Parameter(Mandatory)][string]$Database,
    [string]$Schema = 'gst_billing',
    [string]$SslMode = 'prefer',
    [string]$OutFile = ''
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

$pgDump = Find-PgTool 'pg_dump'

if (-not $env:PGPASSWORD) {
    $secure = Read-Host "Password for $User@$HostName" -AsSecureString
    $env:PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
}

if (-not $OutFile) {
    $OutFile = Join-Path $PSScriptRoot ("..\backups\{0}-{1}.dump" -f $Schema, (Get-Date -Format 'yyyyMMdd-HHmmss'))
}
$OutFile = [IO.Path]::GetFullPath($OutFile)
New-Item -ItemType Directory -Force -Path (Split-Path $OutFile) | Out-Null

# Environment variables keep the database name case-sensitive (no shell quoting involved).
$env:PGHOST = $HostName; $env:PGPORT = "$Port"; $env:PGUSER = $User; $env:PGDATABASE = $Database; $env:PGSSLMODE = $SslMode

& $pgDump -n $Schema -Fc --no-owner --no-privileges -f $OutFile
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed (exit code $LASTEXITCODE)." }

Write-Host "Dump written to $OutFile" -ForegroundColor Green
Write-Host 'Copy it to the other machine together with scripts\restore-database.ps1. Treat it as confidential.'
