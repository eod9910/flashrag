# Start FlashRAG Application Script
# This script starts all components of the FlashRAG application

Write-Host "Starting FlashRAG Application..." -ForegroundColor Green
Write-Host "====================================" -ForegroundColor Green

# Function to check if a port is in use
function Test-PortInUse {
    param($port)
    
    try {
        $connections = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
        return ($connections -ne $null)
    } catch {
        return $false
    }
}

# Kill any processes that might be using our ports
foreach ($port in @(3000, 3001, 8000)) {
    if (Test-PortInUse -port $port) {
        Write-Host "Port $port is already in use. Stopping existing process..." -ForegroundColor Yellow
        try {
            Get-Process -Id (Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue).OwningProcess | Stop-Process -Force
            Write-Host "  Successfully stopped process on port $port" -ForegroundColor Gray
            Start-Sleep -Seconds 2  # Give it time to fully release the port
        } catch {
            Write-Host "  Failed to stop process on port $port" -ForegroundColor Red
        }
    }
}

# For LightRAG, we'll use the start-lightrag.ps1 script directly in a separate terminal
Write-Host "Step 1: Starting LightRAG Server (you must open a new terminal)..." -ForegroundColor Cyan
Write-Host "  Run this command in a new terminal:" -ForegroundColor Yellow
Write-Host "  .\start-lightrag.ps1" -ForegroundColor White -BackgroundColor DarkBlue

# Pause for user to start LightRAG in a separate terminal
Write-Host "  Press Enter after you've started LightRAG in another terminal..." -ForegroundColor Cyan
Read-Host > $null

# Wait for LightRAG to initialize (check its health endpoint)
Write-Host "  Checking if LightRAG server is running..." -ForegroundColor Gray
$lightragReady = $false
$attempts = 0
$maxAttempts = 15

while (-not $lightragReady -and $attempts -lt $maxAttempts) {
    try {
        $response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/health" -Method GET -TimeoutSec 1 -ErrorAction SilentlyContinue
        if ($response.StatusCode -eq 200) {
            $lightragReady = $true
            Write-Host "  LightRAG server is ready!" -ForegroundColor Green
        }
    } catch {
        Write-Host "  Still waiting for LightRAG... (Attempt $($attempts+1)/$maxAttempts)" -ForegroundColor Yellow
        Start-Sleep -Seconds 2
    }
    $attempts++
}

if (-not $lightragReady) {
    Write-Host "WARNING: LightRAG server might not be fully initialized, continuing anyway..." -ForegroundColor Yellow
    Write-Host "If you encounter issues, make sure LightRAG is running properly." -ForegroundColor Yellow
}

# Start Backend Server
Write-Host "Step 2: Starting Backend Server..." -ForegroundColor Cyan
$backendJob = Start-Job -ScriptBlock {
    Set-Location -Path "$using:PWD\backend\server"
    node server.js
}

# Wait a bit for backend to start
Start-Sleep -Seconds 5
$backendOutput = Receive-Job -Job $backendJob -Keep
Write-Host "  Backend server started with output: $backendOutput" -ForegroundColor Gray

# Start Frontend
Write-Host "Step 3: Starting Frontend..." -ForegroundColor Cyan
$frontendJob = Start-Job -ScriptBlock {
    Set-Location -Path "$using:PWD\frontend"
    npm run dev
}

# Wait a bit for frontend to start
Start-Sleep -Seconds 5
$frontendOutput = Receive-Job -Job $frontendJob -Keep
Write-Host "  Frontend started with output: $frontendOutput" -ForegroundColor Gray

# Display service URLs and job information
Write-Host "====================================" -ForegroundColor Green
Write-Host "FlashRAG components status:" -ForegroundColor Green
Write-Host "  - LightRAG: Running in separate terminal" -ForegroundColor White
Write-Host "  - Backend: Running as job ID $($backendJob.Id)" -ForegroundColor White
Write-Host "  - Frontend: Running as job ID $($frontendJob.Id)" -ForegroundColor White
Write-Host "====================================" -ForegroundColor Green
Write-Host "URLs:" -ForegroundColor Cyan
Write-Host "  - Frontend: http://localhost:3000" -ForegroundColor White
Write-Host "  - Backend API: http://localhost:3001" -ForegroundColor White
Write-Host "  - LightRAG API: http://localhost:8000" -ForegroundColor White
Write-Host "  - LightRAG Docs: http://localhost:8000/docs" -ForegroundColor White
Write-Host "====================================" -ForegroundColor Green

# Create a stop script for the background jobs
$stopScriptContent = @"
# Stop FlashRAG Jobs Script
Write-Host "Stopping FlashRAG jobs..." -ForegroundColor Cyan
Stop-Job -Id $($backendJob.Id),$($frontendJob.Id) -ErrorAction SilentlyContinue
Remove-Job -Id $($backendJob.Id),$($frontendJob.Id) -ErrorAction SilentlyContinue

# Also kill processes on our ports to be sure
foreach (`$port in @(3000, 3001)) {
    try { 
        Get-Process -Id (Get-NetTCPConnection -LocalPort `$port -ErrorAction SilentlyContinue).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force 
        Write-Host "  Stopped process on port `$port" -ForegroundColor Gray
    } catch { 
        Write-Host "  No process on port `$port" -ForegroundColor Gray
    }
}

Write-Host "Backend and Frontend stopped!" -ForegroundColor Green
Write-Host "Remember to stop LightRAG separately with .\stop-lightrag.ps1" -ForegroundColor Yellow
"@

$stopScriptContent | Out-File -FilePath "stop-flashrag.ps1" -Force
Write-Host "Created stop-flashrag.ps1 script to stop backend and frontend" -ForegroundColor Green
Write-Host "Use stop-lightrag.ps1 to stop LightRAG" -ForegroundColor Yellow 