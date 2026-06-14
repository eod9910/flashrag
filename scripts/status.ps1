# FlashRAG Status Check
# Quick command to check server status: .\status

# Get project root (parent of scripts folder)
$projectRoot = Split-Path -Parent $PSScriptRoot

Write-Host ""
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "   FlashRAG Server Status" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""

$services = @(
    @{Name="LightRAG"; Port=8000; URL="http://localhost:8000/health"},
    @{Name="Docling"; Port=8001; URL="http://localhost:8001/health"},
    @{Name="Backend"; Port=3001; URL="http://localhost:3001/api/health"},
    @{Name="Frontend"; Port=3000; URL="http://localhost:3000"}
)

foreach ($service in $services) {
    Write-Host "$($service.Name) (port $($service.Port)):" -NoNewline -ForegroundColor White
    
    # Check if port is listening
    $listening = Get-NetTCPConnection -LocalPort $service.Port -State Listen -ErrorAction SilentlyContinue
    
    if ($listening) {
        Write-Host " Port OK" -NoNewline -ForegroundColor Green
        
        # Try to hit the health endpoint
        try {
            $response = Invoke-WebRequest -Uri $service.URL -Method GET -TimeoutSec 2 -ErrorAction Stop
            if ($response.StatusCode -eq 200) {
                Write-Host " | HTTP OK" -ForegroundColor Green
            } else {
                Write-Host " | HTTP $($response.StatusCode)" -ForegroundColor Yellow
            }
        } catch {
            Write-Host " | HTTP Error" -ForegroundColor Yellow
        }
    } else {
        Write-Host " NOT RUNNING" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "To view detailed health: " -NoNewline -ForegroundColor White
Write-Host "Invoke-WebRequest http://localhost:3001/api/health | ConvertFrom-Json" -ForegroundColor Cyan
Write-Host ""
