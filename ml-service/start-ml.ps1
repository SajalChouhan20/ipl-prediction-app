# Starts the FastAPI ML server on http://127.0.0.1:8000 (required for predictions)
# Create venv with Python 3.13 (not 3.14): py -3.13 -m venv .venv
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here

$activate = Join-Path $here ".venv\Scripts\Activate.ps1"
if (Test-Path $activate) {
  . $activate
  Write-Host "Using virtual env: $here\.venv" -ForegroundColor Green
} else {
  Write-Host "No .venv found — using system Python. Create: py -3.13 -m venv .venv" -ForegroundColor Yellow
}

python --version
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
