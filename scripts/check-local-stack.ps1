$ErrorActionPreference = "Stop"

Write-Host "=== RASS Local Stack Check ==="

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Host "Docker: NOT FOUND"
} else {
  $v = (& docker version 2>$null | Out-String)
  if ($v -match "(?m)^Server:") {
    Write-Host "Docker: OK"
  } else {
    Write-Host "Docker: NOT RUNNING (open Docker Desktop)"
  }
}

try {
  $ps = & docker ps --format "table {{.Names}}\t{{.Ports}}\t{{.Status}}" 2>$null
  Write-Host ""
  Write-Host "Containers:"
  Write-Host $ps
} catch {}

Write-Host ""
try {
  $hb = Invoke-RestMethod -TimeoutSec 3 -Uri "http://127.0.0.1:8000/api/v2/heartbeat"
  Write-Host "Chroma local heartbeat: OK ($hb)"
} catch {
  Write-Host "Chroma local heartbeat: FAIL ($($_.Exception.Message))"
}

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$dataDir = Join-Path $repoRoot "chroma_data"
$urlFile = Join-Path $dataDir "cloudflared-url.txt"
$outLog = Join-Path $dataDir "cloudflared.out.log"
$errLog = Join-Path $dataDir "cloudflared.err.log"

Write-Host ""
$cf = Get-Process cloudflared -ErrorAction SilentlyContinue
if ($cf) {
  Write-Host "cloudflared: RUNNING"
} else {
  Write-Host "cloudflared: NOT RUNNING"
}

if (Test-Path $urlFile) {
  $url = (Get-Content $urlFile -ErrorAction SilentlyContinue | Select-Object -First 1).Trim()
  if ($url) {
    Write-Host "Tunnel URL file: $url"
    try {
      $remote = Invoke-RestMethod -TimeoutSec 6 -Uri ($url.TrimEnd('/') + "/api/v2/heartbeat")
      Write-Host "Chroma remote heartbeat: OK ($remote)"
    } catch {
      Write-Host "Chroma remote heartbeat: FAIL ($($_.Exception.Message))"
    }
  }
} else {
  Write-Host "Tunnel URL file: not found ($urlFile)"
  $paths = @($outLog, $errLog) | Where-Object { Test-Path $_ }
  if ($paths.Count -gt 0) {
    $hit = Select-String -Path $paths -Pattern "https://.*\.trycloudflare\.com" -AllMatches -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($hit) {
      $url = ($hit.Matches[0].Value).Trim()
      Write-Host "Found tunnel URL in log: $url"
      try {
        $remote = Invoke-RestMethod -TimeoutSec 6 -Uri ($url.TrimEnd('/') + "/api/v2/heartbeat")
        Write-Host "Chroma remote heartbeat: OK ($remote)"
      } catch {
        Write-Host "Chroma remote heartbeat: FAIL ($($_.Exception.Message))"
      }
    } else {
      Write-Host "Tip: tunnel URL might be in $outLog or $errLog"
    }
  }
  Write-Host "Tip: start a logged tunnel with: .\\scripts\\start-cloudflared-tunnel.ps1 -Restart"
}
