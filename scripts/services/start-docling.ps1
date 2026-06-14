# Start Docling Document Preprocessing Service
# This script starts the Docling service on port 8001
#.\start-docling.ps1
$WorkingDir = Join-Path -Path (Get-Location) -ChildPath "backend\docling-service"
Write-Host "Starting Docling service from $WorkingDir" -ForegroundColor Green

# Kill any processes on port 8001
Write-Host "Stopping any existing processes on port 8001..." -ForegroundColor Yellow
try { 
    Get-Process -Id (Get-NetTCPConnection -LocalPort 8001 -ErrorAction SilentlyContinue).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force 
    Write-Host "  Stopped process on port 8001" -ForegroundColor Gray
} catch { 
    Write-Host "  No process on port 8001" -ForegroundColor Gray
}

# Change to Docling directory
Set-Location -Path $WorkingDir

# Check if virtual environment exists
if (-not (Test-Path ".\venv")) {
    Write-Host "Virtual environment not found. Creating..." -ForegroundColor Yellow
    py -m venv venv
    Write-Host "Virtual environment created" -ForegroundColor Green
}

# Activate virtual environment
Write-Host "Activating virtual environment..." -ForegroundColor Cyan
& ".\venv\Scripts\Activate.ps1"

# Check if dependencies are installed
Write-Host "Checking dependencies..." -ForegroundColor Cyan
$pipList = py -m pip list
if ($pipList -notmatch "docling") {
    Write-Host "Installing Docling dependencies..." -ForegroundColor Yellow
    py -m pip install -r requirements.txt
    Write-Host "Dependencies installed" -ForegroundColor Green
} else {
    Write-Host "Dependencies already installed" -ForegroundColor Green
}

# Start Docling server
Write-Host "=" * 60 -ForegroundColor Green
Write-Host "Starting Docling Document Processor" -ForegroundColor Green
Write-Host "Host: 127.0.0.1" -ForegroundColor White
Write-Host "Port: 8001" -ForegroundColor White
Write-Host "=" * 60 -ForegroundColor Green

py server.py

# Keep window open on error
if ($LASTEXITCODE -ne 0) {
    Write-Host "Docling server exited with error code $LASTEXITCODE" -ForegroundColor Red
    Write-Host "Press Enter to exit..." -ForegroundColor Cyan
    Read-Host
}
