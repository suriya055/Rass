$ErrorActionPreference = "Stop"

$taskName = "RASS - Chroma + Tunnel"

Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue | Out-Null

Write-Host "Removed Task Scheduler task: $taskName"
