# Start LightRAG Server Script
# This script starts only the LightRAG server with proper virtual environment activation

$WorkingDir = Join-Path -Path (Get-Location) -ChildPath "LightRAG"
Write-Host "Starting LightRAG server from $WorkingDir" -ForegroundColor Green

# Kill any processes that might be using port 8000
Write-Host "Stopping any existing processes on port 8000..." -ForegroundColor Yellow
try { 
    Get-Process -Id (Get-NetTCPConnection -LocalPort 8000 -ErrorAction SilentlyContinue).OwningProcess -ErrorAction SilentlyContinue | Stop-Process -Force 
    Write-Host "  Stopped process on port 8000" -ForegroundColor Gray
} catch { 
    Write-Host "  No process on port 8000" -ForegroundColor Gray
}

# Change to the LightRAG directory
Set-Location -Path $WorkingDir

# Activate the virtual environment
Write-Host "Activating virtual environment..." -ForegroundColor Cyan
& "$WorkingDir\venv\Scripts\Activate.ps1"

# Check if pipmaster is installed in the virtual environment
Write-Host "Checking for pipmaster..." -ForegroundColor Cyan
try {
    python -c "import pipmaster; print(f'pipmaster version {pipmaster.__version__} found.')"
    $pipmasterExists = $true
} catch {
    $pipmasterExists = $false
    Write-Host "pipmaster not found. Installing..." -ForegroundColor Yellow
    pip install pipmaster
}

# Set environment variable to disable Unicode box drawing
Write-Host "Setting environment variables for ASCII compatibility..." -ForegroundColor Cyan
$env:PYTHONIOENCODING = "utf-8:replace"  # This will replace characters that can't be displayed
$env:PYTHONLEGACYWINDOWSSTDIO = "1"

# --- LightRAG Configuration Notes ---
# LightRAG now reads LLM and Embedding configuration (provider, model, API key, host)
# directly from environment variables (or defaults specified in lightrag_server.py).
# It attempts to load these first from ../../backend/.env, then system environment.
# Ensure the necessary variables (e.g., EMBEDDING_BINDING, EMBEDDING_MODEL, EMBEDDING_API_KEY, 
# LLM_BINDING, LLM_MODEL, LLM_API_KEY, OPENAI_API_KEY, etc.) are set correctly in backend/.env.
# ----------------------------------

# Create a simple Python wrapper to start LightRAG server with minimal output
$pythonWrapperCode = @"
# Wrapper script to start LightRAG with minimal logging
import os
import sys
import importlib.util

# Import the lightrag_server module
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from lightrag.api import lightrag_server

# Override the splash screen function to avoid encoding issues
def simple_splash(args):
    print('='*50)
    print('Starting LightRAG Server')
    print(f'Host: {args.host}')
    print(f'Port: {args.port}')
    print('='*50)

# Patch the module
lightrag_server.display_splash_screen = simple_splash

# Run the server
if __name__ == '__main__':
    # Call the main function from the server
    lightrag_server.main()
"@

# Save the Python wrapper to a temporary file
$wrapperPath = Join-Path -Path $WorkingDir -ChildPath "run_lightrag.py"
$pythonWrapperCode | Out-File -FilePath $wrapperPath -Encoding utf8

# Run the LightRAG server (it will pick up config from backend/.env or system env)
Write-Host "Starting LightRAG server..." -ForegroundColor Green
Write-Host "Running: python run_lightrag.py" -ForegroundColor Gray
python run_lightrag.py # No command-line args needed for config now

# Keep the window open
Write-Host "Press Enter to exit..." -ForegroundColor Cyan
Read-Host 