param(
  [int]$MaxWaitSeconds = 300
)

$ErrorActionPreference = "Stop"

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$dataDir = Join-Path $repoRoot "chroma_data"
New-Item -ItemType Directory -Force -Path $dataDir | Out-Null

$outLog = Join-Path $dataDir "cloudflared.out.log"
$errLog = Join-Path $dataDir "cloudflared.err.log"
$urlFile = Join-Path $dataDir "cloudflared-url.txt"

function Wait-Docker {
  $deadline = (Get-Date).AddSeconds([Math]::Max(10, $MaxWaitSeconds))
  while ((Get-Date) -lt $deadline) {
    try {
      $out = & docker version 2>$null | Out-String
      if ($out -match "(?m)^Server:") { return $true }
    } catch {}
    Start-Sleep -Seconds 3
  }
  return $false
}

function Test-Internet {
  try {
    $null = Invoke-WebRequest -UseBasicParsing -TimeoutSec 4 -Uri "https://1.1.1.1" 
    return $true
  } catch {
    return $false
  }
}

function Ensure-ChromaRunning {
  $running = & docker ps --format "{{.Names}}" 2>$null | Select-String -SimpleMatch "rass-chroma"
  if ($running) { return }

  Write-Host "Starting Chroma (detached)..."
  & (Join-Path $repoRoot "scripts\\start-chroma-docker.ps1") -Detach | Out-Null
}

function Ensure-CloudflaredRunning {
  $procs = Get-Process -Name "cloudflared" -ErrorAction SilentlyContinue
  if ($procs) {
    $paths = @($outLog, $errLog) | Where-Object { Test-Path $_ }
    if (-not (Test-Path $urlFile) -and $paths.Count -gt 0) {
      $hit = Select-String -Path $paths -Pattern "https://.*\.trycloudflare\.com" -AllMatches -ErrorAction SilentlyContinue | Select-Object -First 1
      if ($hit) {
        $url = ($hit.Matches[0].Value).Trim()
        Set-Content -Encoding Ascii -Path $urlFile -Value $url
      }
    }
    return
  }

  if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
    Write-Error "cloudflared not found on PATH. Install with: winget install Cloudflare.cloudflared"
  }

  Write-Host "Starting cloudflared quick tunnel (background)..."
  if (Test-Path $outLog) { Remove-Item -Force $outLog -ErrorAction SilentlyContinue }
  if (Test-Path $errLog) { Remove-Item -Force $errLog -ErrorAction SilentlyContinue }
  if (Test-Path $urlFile) { Remove-Item -Force $urlFile -ErrorAction SilentlyContinue }

  Start-Process -FilePath "cloudflared" -NoNewWindow `
    -RedirectStandardOutput $outLog -RedirectStandardError $errLog `
    -ArgumentList @("tunnel","--url","http://127.0.0.1:8000","--edge-ip-version","4") | Out-Null
}

function Capture-TunnelUrl {
  $deadline = (Get-Date).AddSeconds([Math]::Max(10, $MaxWaitSeconds))
  while ((Get-Date) -lt $deadline) {
    $paths = @($outLog, $errLog) | Where-Object { Test-Path $_ }
    if ($paths.Count -gt 0) {
      $hit = Select-String -Path $paths -Pattern "https://.*\.trycloudflare\.com" -AllMatches -ErrorAction SilentlyContinue |
        Select-Object -First 1
      if ($hit) {
        $url = ($hit.Matches[0].Value).Trim()
        Set-Content -Encoding Ascii -Path $urlFile -Value $url
        Write-Host "Tunnel URL: $url"
        return
      }
    }
    Start-Sleep -Seconds 2
  }

  Write-Warning "Could not capture tunnel URL yet. Check $outLog and $errLog"
}

Write-Host "Waiting for internet (max ${MaxWaitSeconds}s)..."
$deadline = (Get-Date).AddSeconds([Math]::Max(10, $MaxWaitSeconds))
while ((Get-Date) -lt $deadline) {
  if (Test-Internet) { break }
  Start-Sleep -Seconds 3
}

Write-Host "Waiting for Docker Desktop (max ${MaxWaitSeconds}s)..."
if (-not (Wait-Docker)) {
  throw "Docker Desktop engine not ready. Open Docker Desktop, wait for it to say Running, then rerun this script."
}

Ensure-ChromaRunning
Ensure-CloudflaredRunning
Capture-TunnelUrl

Write-Host "Done. Keep this machine ON for Chroma + tunnel uptime."
