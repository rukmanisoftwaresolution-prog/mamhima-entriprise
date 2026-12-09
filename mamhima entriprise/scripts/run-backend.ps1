<#
  Starts the Spring Boot backend using settings from .env.local (or the file given by -EnvFile).
  With -Profile dev|prod it also loads .env.<profile> (if present) on top and activates that Spring profile.
  Usage:  powershell -File scripts\run-backend.ps1 [-Profile dev]
#>
param(
    [string]$EnvFile = (Join-Path $PSScriptRoot '..\.env.local'),
    [string]$Profile = ''
)

if (-not (Test-Path $EnvFile)) { throw "Missing $EnvFile. Copy .env.example to .env.local and fill it in." }
$files = @($EnvFile)
if ($Profile) {
    $files += (Join-Path $PSScriptRoot "..\.env.$Profile")
    $env:SPRING_PROFILES_ACTIVE = $Profile
}
foreach ($file in $files) {
    if (-not (Test-Path $file)) { continue }
    Get-Content $file | ForEach-Object {
        if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$') { [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process') }
    }
}

Set-Location (Join-Path $PSScriptRoot '..\backend')
& .\mvnw.cmd -B spring-boot:run
