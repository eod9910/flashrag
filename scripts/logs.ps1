# FlashRAG View Logs Script
# Quick command to see server output: .\logs

Write-Host ""
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "   FlashRAG Server Logs" -ForegroundColor Green
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""

# Check if job IDs file exists
if (-not (Test-Path ".flashrag-jobs")) {
    Write-Host "No servers running. Start them with: .\start" -ForegroundColor Yellow
    Write-Host ""
    exit
}

# Read job IDs
$jobIds = Get-Content ".flashrag-jobs" | Where-Object { $_ -match '\d+' }
$names = @("LightRAG", "Docling", "Backend", "Frontend")

Write-Host "Fetching logs from all running servers..." -ForegroundColor Yellow
Write-Host ""

for ($i = 0; $i -lt $jobIds.Count; $i++) {
    $jobId = $jobIds[$i]
    $name = $names[$i]
    
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
    Write-Host " $name (Job ID: $jobId)" -ForegroundColor Green
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
    
    try {
        $output = Receive-Job -Id $jobId -Keep -ErrorAction Stop
        if ($output) {
            $output | Select-Object -Last 20 | ForEach-Object { Write-Host $_ }
        } else {
            Write-Host "  (No output yet)" -ForegroundColor Gray
        }
    } catch {
        Write-Host "  Error reading job: $_" -ForegroundColor Red
    }
    Write-Host ""
}

Write-Host "To see live updates, run: Get-Job | Receive-Job -Keep" -ForegroundColor Yellow
Write-Host ""

