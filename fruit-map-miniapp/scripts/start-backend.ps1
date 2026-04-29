$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$backend = Join-Path $root 'backend'
$node = 'C:\Program Files\nodejs\node.exe'
$pidFile = Join-Path $backend 'backend.pid'
$errFile = Join-Path $backend 'backend.err.log'

if (-not (Test-Path $node)) {
  Write-Host "[ERROR] Node.js not found: $node"
  exit 1
}

if (Test-Path $pidFile) {
  $existingPid = (Get-Content -Raw $pidFile).Trim()
  if ($existingPid -and (Get-Process -Id $existingPid -ErrorAction SilentlyContinue)) {
    Write-Host "[INFO] Backend is already running. PID=$existingPid"
    Write-Host '[INFO] Health: http://192.168.3.60:3000/health'
    exit 0
  }
}

$startInfo = New-Object System.Diagnostics.ProcessStartInfo
$startInfo.FileName = $node
$startInfo.Arguments = 'server.js'
$startInfo.WorkingDirectory = $backend
$startInfo.UseShellExecute = $false
$startInfo.CreateNoWindow = $true
$process = New-Object System.Diagnostics.Process
$process.StartInfo = $startInfo
$null = $process.Start()
Set-Content -Path $pidFile -Value $process.Id -Encoding ASCII
Start-Sleep -Seconds 2

try {
  $health = Invoke-RestMethod -Uri 'http://127.0.0.1:3000/health' -Method GET -TimeoutSec 5
  Write-Host "[OK] Backend started. PID=$($process.Id)"
  Write-Host "[OK] $($health.data.status)"
  Write-Host '[INFO] Local: http://127.0.0.1:3000/health'
  Write-Host '[INFO] LAN:   http://192.168.3.60:3000/health'
} catch {
  Write-Host "[ERROR] Backend process started but health check failed. PID=$($process.Id)"
  Write-Host "[INFO] Error: $($_.Exception.Message)"
  Write-Host "[INFO] See: $errFile"
  exit 1
}