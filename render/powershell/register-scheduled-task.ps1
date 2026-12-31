# Registers logon + daily 21:00 render task with start-when-available (run if missed).
param(
  [string]$RepoRoot = "E:\video editing dashboard",
  [string]$TaskName = "VideoOpsDashboardRenderNode"
)

$ErrorActionPreference = "Stop"
$scriptPath = Join-Path $RepoRoot "render\powershell\render.ps1"
if (-not (Test-Path -LiteralPath $scriptPath)) { throw "render.ps1 not found at $scriptPath" }

$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$scriptPath`" -RepoRoot `"$RepoRoot`""
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable

$logonTrigger = New-ScheduledTaskTrigger -AtLogOn
$dailyTrigger = New-ScheduledTaskTrigger -Daily -At "21:00"

Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger @($logonTrigger, $dailyTrigger) -Settings $settings -Description "Video Ops Dashboard render node heartbeat + job processor" -Force
Write-Host "Registered scheduled task '$TaskName' (logon + daily 21:00, start when available)."