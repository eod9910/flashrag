# FlashRAG Unified Stop Script
# Simple command to stop all servers: .\stop

# Get project root (parent of scripts folder)
$projectRoot = Split-Path -Parent $PSScriptRoot

Write-Host ""
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "   Stopping FlashRAG Servers" -ForegroundColor Yellow
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""

$stopped = 0
$notRunning = 0

# Try to stop by saved PIDs first
$pidsFile = "$projectRoot\.flashrag-pids.json"
if (Test-Path $pidsFile) {
    Write-Host "Stopping servers by saved PIDs..." -ForegroundColor Yellow
    $pids = Get-Content $pidsFile | ConvertFrom-Json
    
    foreach ($service in @("lightrag", "docling", "backend", "frontend")) {
        $pid = $pids.$service
        if ($pid) {
            try {
                $process = Get-Process -Id $pid -ErrorAction Stop
                Stop-Process -Id $pid -Force
                Write-Host "  $service stopped (PID: $pid)" -ForegroundColor Green
                $stopped++
            } catch {
                Write-Host "  $service not running (PID: $pid)" -ForegroundColor Gray
                $notRunning++
            }
        }
    }
    
    Remove-Item $pidsFile -Force
    Write-Host ""
}

# Also stop by port (fallback)
Write-Host "Checking ports for any remaining processes..." -ForegroundColor Yellow

function Stop-PortProcess {
    param($port, $name)
    try { 
        $connections = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue
        if ($connections) {
            foreach ($conn in $connections) {
                $process = Get-Process -Id $conn.OwningProcess -ErrorAction SilentlyContinue
                if ($process -and $process.Id -ne 0 -and $process.Name -ne "Idle") {
                    Stop-Process -Id $process.Id -Force
                    Write-Host "  $name stopped (port $port, PID: $($process.Id))" -ForegroundColor Green
                    return $true
                }
            }
        }
    } catch { }
    return $false
}

$portsStopped = 0
if (Stop-PortProcess 3000 "Frontend") { $portsStopped++ }
if (Stop-PortProcess 3001 "Backend") { $portsStopped++ }
if (Stop-PortProcess 8001 "Docling") { $portsStopped++ }
if (Stop-PortProcess 8000 "LightRAG") { $portsStopped++ }

if ($portsStopped -eq 0) {
    Write-Host "  No processes found on ports" -ForegroundColor Gray
}

Write-Host ""
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "   All Servers Stopped" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""

if ($stopped -gt 0) {
    Write-Host "Stopped $stopped server(s)" -ForegroundColor Green
}
if ($portsStopped -gt 0) {
    Write-Host "Cleaned up $portsStopped process(es) by port" -ForegroundColor Green
}
Write-Host ""
