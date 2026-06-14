# Stop LightRAG Server
# This script stops any processes running on port 8000 (LightRAG server)

Write-Host "Stopping LightRAG server..." -ForegroundColor Cyan

# Find and stop processes using port 8000
$processUsingPort = Get-NetTCPConnection -LocalPort 8000 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess
if ($processUsingPort) {
    $process = Get-Process -Id $processUsingPort -ErrorAction SilentlyContinue
    if ($process) {
        Write-Host "Found process using port 8000: $($process.ProcessName) (PID: $($process.Id))" -ForegroundColor Yellow
        try {
            Stop-Process -Id $processUsingPort -Force
            Write-Host "Successfully stopped process $($process.ProcessName)" -ForegroundColor Green
        } catch {
            Write-Host "Failed to stop the process. You may need to run this script as administrator." -ForegroundColor Red
            Write-Host "Error: $_" -ForegroundColor Red
        }
    }
} else {
    Write-Host "No process found using port 8000. LightRAG server might not be running." -ForegroundColor Yellow
}

Write-Host "Press Enter to exit..." -ForegroundColor Cyan
Read-Host 