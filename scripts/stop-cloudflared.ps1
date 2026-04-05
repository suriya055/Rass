$ErrorActionPreference = "Stop"

Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue

Write-Host "Stopped cloudflared (if it was running)."
