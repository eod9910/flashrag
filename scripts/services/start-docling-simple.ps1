# Start Docling Document Preprocessing Service (Simple Version)
# This script starts the Docling service on port 8001

Write-Host "Starting Docling Document Processor..." -ForegroundColor Green

# Kill any processes on port 8001
Write-Host "Checking port 8001..." -ForegroundColor Yellow
try { 
    Get-Process -Id (Get-NetTCPConnection -LocalPort 8001 -ErrorAction SilentlyContinue).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force 
    Write-Host "  Stopped existing process on port 8001" -ForegroundColor Gray
    Start-Sleep -Seconds 2
} catch { 
    Write-Host "  Port 8001 is available" -ForegroundColor Gray
}

# Change to Docling directory
$DoclingDir = Join-Path -Path (Get-Location) -ChildPath "backend\docling-service"
Write-Host "Changing to: $DoclingDir" -ForegroundColor Cyan
Set-Location -Path $DoclingDir

# Start Docling server
Write-Host "============================================================" -ForegroundColor Green
Write-Host "Starting Docling Document Processor" -ForegroundColor Green
Write-Host "Host: 127.0.0.1" -ForegroundColor White
Write-Host "Port: 8001" -ForegroundColor White
Write-Host "============================================================" -ForegroundColor Green
Write-Host ""

py server.py

# Keep window open on error
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "Docling server exited with error code $LASTEXITCODE" -ForegroundColor Red
    Write-Host "Press Enter to exit..." -ForegroundColor Cyan
    Read-Host
}

