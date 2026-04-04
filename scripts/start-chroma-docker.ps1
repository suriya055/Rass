$ErrorActionPreference = "Stop"

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Error "Docker is not installed or not on PATH. Install Docker Desktop first."
}

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$dataDir = Join-Path $repoRoot "chroma_data"
New-Item -ItemType Directory -Force -Path $dataDir | Out-Null

Write-Host "Building Chroma image..."
docker build -t rass-chroma "$repoRoot/deploy/chroma" | Out-Host

Write-Host "Starting ChromaDB on http://localhost:8000 ..."
Write-Host "Data dir: $dataDir"
Write-Host "Press Ctrl+C to stop."

docker run --rm `
  --name rass-chroma `
  -p 8000:8000 `
  -v "${dataDir}:/data/chroma" `
  -e "CHROMA_PATH=/data/chroma" `
  -e "PORT=8000" `
  -e "CHROMA_SERVER_CORS_ALLOW_ORIGINS=*" `
  rass-chroma

