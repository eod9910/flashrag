# FlashRAG Unified Startup Script
# Simple command to start all servers: .\start
# All servers run in background, output to log files

# Get project root (parent of scripts folder)
$projectRoot = Split-Path -Parent $PSScriptRoot

Write-Host ""
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "   FlashRAG Unified Startup" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""

# Create logs directory
$logsDir = "$projectRoot\logs"
if (-not (Test-Path $logsDir)) {
    New-Item -ItemType Directory -Path $logsDir | Out-Null
}

# Function to kill process on port
function Stop-PortProcess {
    param($port)
    try { 
        $connections = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
        foreach ($conn in $connections) {
            $process = Get-Process -Id $conn.OwningProcess -ErrorAction SilentlyContinue
            if ($process -and $process.Id -ne 0 -and $process.Name -ne "Idle") {
                Stop-Process -Id $process.Id -Force
                Start-Sleep -Milliseconds 500
            }
        }
    } catch { }
}

# Load environment variables
Write-Host "[1/5] Loading environment variables..." -ForegroundColor Yellow
$envFile = "$projectRoot\backend\.env"
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^([^#][^=]+)=(.+)$') {
            $key = $matches[1].Trim()
            $value = $matches[2].Trim()
            [System.Environment]::SetEnvironmentVariable($key, $value, "Process")
        }
    }
    Write-Host "  Environment loaded from backend/.env" -ForegroundColor Green
} else {
    Write-Host "  Warning: backend/.env not found!" -ForegroundColor Yellow
}
Write-Host ""

# Clear all ports
Write-Host "[2/5] Clearing ports..." -ForegroundColor Yellow
Stop-PortProcess 8000
Stop-PortProcess 8001
Stop-PortProcess 3001
Stop-PortProcess 3000
Write-Host "  All ports cleared" -ForegroundColor Green
Write-Host ""

# Start LightRAG
Write-Host "[3/5] Starting LightRAG Server (port 8000)..." -ForegroundColor Yellow
$lightragProcess = Start-Process powershell -ArgumentList @(
    "-NoProfile",
    "-Command",
    "cd '$projectRoot\LightRAG'; & 'venv\Scripts\Activate.ps1'; `$env:PYTHONIOENCODING='utf-8:replace'; `$env:PYTHONLEGACYWINDOWSSTDIO='1'; python run_lightrag.py 2>&1 | Tee-Object '$logsDir\lightrag.log'"
) -PassThru -WindowStyle Hidden
Write-Host "  Started (PID: $($lightragProcess.Id))" -ForegroundColor Gray

# Start Docling
Write-Host "[4/5] Starting Docling Service (port 8001)..." -ForegroundColor Yellow
$doclingProcess = Start-Process powershell -ArgumentList @(
    "-NoProfile",
    "-Command",
    "cd '$projectRoot\backend\docling-service'; py server.py 2>&1 | Tee-Object '$logsDir\docling.log'"
) -PassThru -WindowStyle Hidden
Write-Host "  Started (PID: $($doclingProcess.Id))" -ForegroundColor Gray

# Start Backend
Write-Host "[5/5] Starting Backend & Frontend..." -ForegroundColor Yellow
$backendProcess = Start-Process powershell -ArgumentList @(
    "-NoProfile",
    "-Command",
    "cd '$projectRoot'; node scripts\services\start-backend.js 2>&1 | Tee-Object '$logsDir\backend.log'"
) -PassThru -WindowStyle Hidden
Write-Host "  Backend started (PID: $($backendProcess.Id))" -ForegroundColor Gray

# Start Frontend
$frontendProcess = Start-Process powershell -ArgumentList @(
    "-NoProfile",
    "-Command",
    "cd '$projectRoot\frontend'; npm run dev 2>&1 | Tee-Object '$logsDir\frontend.log'"
) -PassThru -WindowStyle Hidden
Write-Host "  Frontend started (PID: $($frontendProcess.Id))" -ForegroundColor Gray

# Save PIDs
$pids = @{
    lightrag = $lightragProcess.Id
    docling = $doclingProcess.Id
    backend = $backendProcess.Id
    frontend = $frontendProcess.Id
}
$pids | ConvertTo-Json | Set-Content "$projectRoot\.flashrag-pids.json"

Write-Host ""
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "   All Servers Started!" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Process IDs:" -ForegroundColor White
Write-Host "  LightRAG:  $($lightragProcess.Id)" -ForegroundColor Gray
Write-Host "  Docling:   $($doclingProcess.Id)" -ForegroundColor Gray
Write-Host "  Backend:   $($backendProcess.Id)" -ForegroundColor Gray
Write-Host "  Frontend:  $($frontendProcess.Id)" -ForegroundColor Gray
Write-Host ""
Write-Host "Logs are being written to: $logsDir\" -ForegroundColor Cyan
Write-Host ""
Write-Host "Wait 10-20 seconds for initialization..." -ForegroundColor Yellow
Write-Host ""
Write-Host "URLs:" -ForegroundColor White
Write-Host "  Frontend:     http://localhost:3000" -ForegroundColor Cyan
Write-Host "  Backend API:  http://localhost:3001" -ForegroundColor Cyan
Write-Host "  LightRAG:     http://localhost:8000/docs" -ForegroundColor Cyan
Write-Host "  Docling:      http://localhost:8001" -ForegroundColor Cyan
Write-Host ""
Write-Host "Commands:" -ForegroundColor White
Write-Host "  Stop all:     .\stop" -ForegroundColor Gray
Write-Host "  View status:  .\status" -ForegroundColor Gray
Write-Host "  View logs:    Get-Content logs\backend.log -Tail 20 -Wait" -ForegroundColor Gray
Write-Host ""
