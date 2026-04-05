param(
  [string]$OriginUrl = "http://127.0.0.1:8000",
  [ValidateSet("4","6")]
  [string]$EdgeIpVersion = "4",
  [switch]$Restart,
  [int]$MaxWaitSeconds = 60
)

$ErrorActionPreference = "Stop"

if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
  throw "cloudflared not found. Install with: winget install Cloudflare.cloudflared"
}

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$dataDir = Join-Path $repoRoot "chroma_data"
New-Item -ItemType Directory -Force -Path $dataDir | Out-Null

$outLog = Join-Path $dataDir "cloudflared.out.log"
$errLog = Join-Path $dataDir "cloudflared.err.log"
$urlFile = Join-Path $dataDir "cloudflared-url.txt"

if ($Restart) {
  Get-Process cloudflared -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 1
}

$existing = Get-Process cloudflared -ErrorAction SilentlyContinue
if ($existing) {
  Write-Host "cloudflared is already running. Use -Restart to restart and capture URL."
  exit 0
}

if (Test-Path $outLog) { Remove-Item -Force $outLog -ErrorAction SilentlyContinue }
if (Test-Path $errLog) { Remove-Item -Force $errLog -ErrorAction SilentlyContinue }
if (Test-Path $urlFile) { Remove-Item -Force $urlFile -ErrorAction SilentlyContinue }

Write-Host "Starting cloudflared tunnel..."
Write-Host "Origin: $OriginUrl"

# Redirect output to a log so we can capture the trycloudflare URL reliably.
# (On Windows, cloudflared may print warnings about cert paths; they are usually non-blocking for quick tunnels.)
Start-Process -FilePath "cloudflared" -NoNewWindow `
  -RedirectStandardOutput $outLog -RedirectStandardError $errLog `
  -ArgumentList @(
    "tunnel",
    "--url", $OriginUrl,
    "--edge-ip-version", $EdgeIpVersion
  ) | Out-Null

$deadline = (Get-Date).AddSeconds([Math]::Max(10, $MaxWaitSeconds))
while ((Get-Date) -lt $deadline) {
  $paths = @($outLog, $errLog) | Where-Object { Test-Path $_ }
  if ($paths.Count -gt 0) {
    $hit = Select-String -Path $paths -Pattern "https://.*\.trycloudflare\.com" -AllMatches -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($hit) {
      $url = ($hit.Matches[0].Value).Trim()
      Set-Content -Encoding Ascii -Path $urlFile -Value $url
      Write-Host "Tunnel URL: $url"
      exit 0
    }
  }
  Start-Sleep -Seconds 2
}

Write-Warning "Tunnel started, but URL not captured yet. Check: $outLog and $errLog"
