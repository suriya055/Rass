$ErrorActionPreference = "Stop"

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Error "Docker is not installed or not on PATH. Install Docker Desktop first."
}

docker stop rass-chroma 2>$null | Out-Null
docker rm rass-chroma 2>$null | Out-Null

Write-Host "Stopped and removed container: rass-chroma"
