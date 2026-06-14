# Stop Docling (port 8001) from repo root
#
# Run:
#   .\stop-docling.ps1
#
# This is a tiny convenience wrapper since there wasn't an existing
# scripts/services/stop-docling.ps1 file yet.

Write-Host "Stopping Docling server (port 8001)..." -ForegroundColor Cyan

try {
  $conn = Get-NetTCPConnection -LocalPort 8001 -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $conn) {
    Write-Host "  No process found listening on port 8001." -ForegroundColor Yellow
    exit 0
  }

  $pid = $conn.OwningProcess
  $proc = Get-Process -Id $pid -ErrorAction SilentlyContinue
  if ($proc) {
    Write-Host "  Found: $($proc.ProcessName) (PID: $pid). Stopping..." -ForegroundColor Yellow
  } else {
    Write-Host "  Found PID: $pid. Stopping..." -ForegroundColor Yellow
  }

  Stop-Process -Id $pid -Force -ErrorAction Stop
  Write-Host "  Stopped Docling process on port 8001." -ForegroundColor Green
  exit 0
} catch {
  Write-Host "  Failed to stop Docling: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}

