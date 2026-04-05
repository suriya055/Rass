param(
  [ValidateSet("AtLogOn","AtStartup")]
  [string]$Trigger = "AtLogOn"
)

$ErrorActionPreference = "Stop"

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$scriptPath = Join-Path $repoRoot "scripts\\auto-start-chroma-tunnel.ps1"
$taskName = "RASS - Chroma + Tunnel"

if (-not (Test-Path $scriptPath)) {
  throw "Missing script: $scriptPath"
}

$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument ("-NoProfile -ExecutionPolicy Bypass -File `"" + $scriptPath + "`"")

$trig = if ($Trigger -eq "AtStartup") {
  New-ScheduledTaskTrigger -AtStartup
} else {
  New-ScheduledTaskTrigger -AtLogOn
}

$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -MultipleInstances IgnoreNew

try {
  Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue | Out-Null
} catch {}

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trig -Settings $settings -Description "Starts local ChromaDB (Docker) and Cloudflare quick tunnel for RASS." | Out-Null

Write-Host "Installed Task Scheduler task: $taskName"
Write-Host "Trigger: $Trigger"
Write-Host "To test now: Task Scheduler → Run, or run: powershell -File `"$scriptPath`""
