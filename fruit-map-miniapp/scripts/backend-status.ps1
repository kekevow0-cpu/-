$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root 'backend'
$pidFile = Join-Path $backend 'backend.pid'

if (-not (Test-Path $pidFile)) {
  Write-Host '[INFO] Backend is not running.'
  exit 1
}

$backendPid = (Get-Content -Raw $pidFile).Trim()
$process = if ($backendPid) { Get-Process -Id $backendPid -ErrorAction SilentlyContinue } else { $null }
if (-not $process) {
  Write-Host '[WARN] PID file exists, but process is not running.'
  exit 1
}

Write-Host "[OK] Backend process is running. PID=$backendPid"
try {
  $health = Invoke-RestMethod -Uri 'http://127.0.0.1:3000/health' -Method GET -TimeoutSec 5
  Write-Host "[OK] Health: $($health.data.status)"
  Write-Host '[INFO] Local: http://127.0.0.1:3000/health'
  Write-Host '[INFO] LAN:   http://192.168.3.60:3000/health'
} catch {
  Write-Host "[ERROR] Process exists, but health check failed: $($_.Exception.Message)"
  exit 1
}