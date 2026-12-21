<#
  Starts the Vite dev server (http://localhost:5173) and proxies /api to the backend port from .env.local.
  Usage:  powershell -File scripts\run-frontend.ps1
#>
param([string]$EnvFile = (Join-Path $PSScriptRoot '..\.env.local'))

$port = '8080'
if (Test-Path $EnvFile) {
    $match = Select-String -Path $EnvFile -Pattern '^\s*PORT=(\d+)\s*$' | Select-Object -First 1
    if ($match) { $port = $match.Matches[0].Groups[1].Value }
}
$env:API_PROXY_TARGET = "http://localhost:$port"

Set-Location (Join-Path $PSScriptRoot '..\frontend')
if (-not (Test-Path node_modules)) { npm install }
npm.cmd run dev -- --host 127.0.0.1
