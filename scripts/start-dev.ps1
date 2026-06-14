# FlashRAG Full Development Startup
# Starts ALL services in separate visible terminals
# Use this when you need the full system with visible output

# Get project root (parent of scripts folder)
$projectRoot = Split-Path -Parent $PSScriptRoot

Write-Host ""
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "   FlashRAG Full Dev Mode" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""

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
Write-Host "[1/3] Loading environment variables..." -ForegroundColor Yellow
$envFile = "$projectRoot\backend\.env"
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^([^#][^=]+)=(.+)$') {
            $key = $matches[1].Trim()
            $value = $matches[2].Trim()
            [System.Environment]::SetEnvironmentVariable($key, $value, "Process")
        }
    }
    Write-Host "  Environment loaded" -ForegroundColor Green
} else {
    Write-Host "  Warning: backend/.env not found!" -ForegroundColor Yellow
}

# Clear all ports
Write-Host "[2/3] Clearing all ports..." -ForegroundColor Yellow
Stop-PortProcess 3000
Stop-PortProcess 3001
Stop-PortProcess 8000
Stop-PortProcess 8001
Write-Host "  All ports cleared" -ForegroundColor Green

# Start all services in separate visible terminals
Write-Host "[3/3] Starting services in separate terminals..." -ForegroundColor Yellow

# LightRAG
$lightragProcess = Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "`$Host.UI.RawUI.WindowTitle = 'LightRAG (8000)'; cd '$projectRoot\LightRAG'; & 'venv\Scripts\Activate.ps1'; python run_lightrag.py"
) -PassThru
Write-Host "  LightRAG terminal opened (PID: $($lightragProcess.Id))" -ForegroundColor Green

# Docling
$doclingProcess = Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "`$Host.UI.RawUI.WindowTitle = 'Docling (8001)'; cd '$projectRoot\backend\docling-service'; py server.py"
) -PassThru
Write-Host "  Docling terminal opened (PID: $($doclingProcess.Id))" -ForegroundColor Green

Start-Sleep -Seconds 2

# Backend
$backendProcess = Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "`$Host.UI.RawUI.WindowTitle = 'Backend (3001)'; cd '$projectRoot'; node scripts\services\start-backend.js"
) -PassThru
Write-Host "  Backend terminal opened (PID: $($backendProcess.Id))" -ForegroundColor Green

Start-Sleep -Seconds 2

# Frontend
$frontendProcess = Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "`$Host.UI.RawUI.WindowTitle = 'Frontend (3000)'; cd '$projectRoot\frontend'; npm run dev"
) -PassThru
Write-Host "  Frontend terminal opened (PID: $($frontendProcess.Id))" -ForegroundColor Green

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
Write-Host "   Full Dev Mode Started!" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Four terminal windows opened:" -ForegroundColor White
Write-Host "  - LightRAG (8000)" -ForegroundColor Cyan
Write-Host "  - Docling (8001)" -ForegroundColor Cyan
Write-Host "  - Backend (3001)" -ForegroundColor Cyan
Write-Host "  - Frontend (3000)" -ForegroundColor Cyan
Write-Host ""
Write-Host "URLs:" -ForegroundColor White
Write-Host "  Frontend:    http://localhost:3000" -ForegroundColor Cyan
Write-Host "  Backend API: http://localhost:3001" -ForegroundColor Cyan
Write-Host "  LightRAG:    http://localhost:8000/docs" -ForegroundColor Cyan
Write-Host "  Docling:     http://localhost:8001" -ForegroundColor Cyan
Write-Host ""
Write-Host "To stop: .\stop  (or close the terminal windows)" -ForegroundColor Gray
Write-Host ""
