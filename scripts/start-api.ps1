$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

$healthCheckFailed = $false
try {
    $health = Invoke-RestMethod -Uri 'http://127.0.0.1:8000/api/v1/health' -TimeoutSec 2
} catch {
    $healthCheckFailed = $true
}
if (-not $healthCheckFailed -and $health.ok -and $health.data.status -eq 'ok' -and $health.data.apiVersion -eq 'v1') {
    throw 'The API is already running on port 8000. Use the existing server instead of starting a duplicate.'
}

$listener = Get-NetTCPConnection -State Listen -LocalPort 8000 -ErrorAction SilentlyContinue
if ($listener) {
    throw 'Port 8000 is already in use. Identify the owning process before stopping it.'
}

$php = Get-Command php -ErrorAction SilentlyContinue
if ($php) {
    $phpExecutable = $php.Source
} elseif (Test-Path 'C:\xampp\php\php.exe') {
    $phpExecutable = 'C:\xampp\php\php.exe'
} else {
    throw 'PHP was not found on PATH or at C:\xampp\php\php.exe. Install PHP or add it to PATH.'
}

& $phpExecutable -S 0.0.0.0:8000 -t backend\public backend\router.php
exit $LASTEXITCODE
