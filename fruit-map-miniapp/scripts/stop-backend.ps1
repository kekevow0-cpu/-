$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root 'backend'
$pidFile = Join-Path $backend 'backend.pid'

if (-not (Test-Path $pidFile)) {
  Write-Host '[INFO] Backend is not running.'
  exit 0
}

$backendPid = (Get-Content -Raw $pidFile).Trim()
$process = if ($backendPid) { Get-Process -Id $backendPid -ErrorAction SilentlyContinue } else { $null }
if ($process) {
  Stop-Process -Id $backendPid -Force
  Write-Host "[OK] Backend stopped. PID=$backendPid"
} else {
  Write-Host '[WARN] PID file exists, but process is not running.'
}
Remove-Item $pidFile -Force -ErrorAction SilentlyContinue