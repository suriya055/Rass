param(
  [switch]$Detach
)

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
if (-not $Detach) {
  Write-Host "Press Ctrl+C to stop."
} else {
  Write-Host "Running in background (-Detach). To stop: docker stop rass-chroma"
}

$envFile = Join-Path $dataDir ".chroma.env"
@(
  "CHROMA_PATH=/data/chroma"
  "PORT=8000"
  'CHROMA_SERVER_CORS_ALLOW_ORIGINS=["*"]'
) | Set-Content -Encoding Ascii -Path $envFile

# Clean up any previous container with the same name (stopped containers cause name conflicts)
docker rm -f rass-chroma 2>$null | Out-Null

$dockerArgs = @(
  "run",
  "--name", "rass-chroma",
  "-p", "8000:8000",
  "-v", "${dataDir}:/data/chroma",
  "--env-file", $envFile,
  "rass-chroma"
)

if ($Detach) {
  # background mode (keep container running even if terminal closes)
  $dockerArgs = @("run", "-d", "--restart", "unless-stopped") + $dockerArgs[1..($dockerArgs.Count - 1)]
} else {
  # foreground mode
  $dockerArgs = @("run", "--rm") + $dockerArgs[1..($dockerArgs.Count - 1)]
}

& docker @dockerArgs
