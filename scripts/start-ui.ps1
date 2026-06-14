# FlashRAG UI Development Startup
# Starts only Frontend + Backend in separate visible terminals
# Use this when working on UI, handwriting, Monaco features

# Get project root (parent of scripts folder)
$projectRoot = Split-Path -Parent $PSScriptRoot

Write-Host ""
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "   FlashRAG UI Dev Mode" -ForegroundColor Green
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

# Clear ports
Write-Host "[2/3] Clearing ports 3000, 3001..." -ForegroundColor Yellow
Stop-PortProcess 3000
Stop-PortProcess 3001
Write-Host "  Ports cleared" -ForegroundColor Green

# Start Backend in its own visible terminal
Write-Host "[3/3] Starting services in separate terminals..." -ForegroundColor Yellow

$backendProcess = Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "`$Host.UI.RawUI.WindowTitle = 'Backend (3001)'; cd '$projectRoot'; node scripts\services\start-backend.js"
) -PassThru
Write-Host "  Backend terminal opened (PID: $($backendProcess.Id))" -ForegroundColor Green

# Small delay to let backend start first
Start-Sleep -Seconds 2

# Start Frontend in its own visible terminal
$frontendProcess = Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "`$Host.UI.RawUI.WindowTitle = 'Frontend (3000)'; cd '$projectRoot\frontend'; npm run dev"
) -PassThru
Write-Host "  Frontend terminal opened (PID: $($frontendProcess.Id))" -ForegroundColor Green

# Save PIDs for stop script
$pids = @{
    backend = $backendProcess.Id
    frontend = $frontendProcess.Id
}
$pids | ConvertTo-Json | Set-Content "$projectRoot\.flashrag-pids.json"

Write-Host ""
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "   UI Dev Mode Started!" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Two terminal windows opened:" -ForegroundColor White
Write-Host "  - Backend (3001)" -ForegroundColor Cyan
Write-Host "  - Frontend (3000)" -ForegroundColor Cyan
Write-Host ""
Write-Host "URLs:" -ForegroundColor White
Write-Host "  Frontend:    http://localhost:3000" -ForegroundColor Cyan
Write-Host "  Backend API: http://localhost:3001" -ForegroundColor Cyan
Write-Host ""
Write-Host "To stop: .\stop  (or close the terminal windows)" -ForegroundColor Gray
Write-Host ""
Write-Host "Note: LightRAG and Docling are NOT running." -ForegroundColor Yellow
Write-Host "      Use .\start for full system." -ForegroundColor Yellow
Write-Host ""
