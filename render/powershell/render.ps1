# Run one render-node cycle (heartbeat, claim, render, upload). Quote paths because the repo lives under "E:\video editing dashboard".
param(
  [string]$RepoRoot = "E:\video editing dashboard",
  [string]$DashboardUrl = $env:DASHBOARD_URL,
  [string]$NodeToken = $env:NODE_TOKEN
)

$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Join-Path $RepoRoot "render")

if (-not $DashboardUrl) { throw "Set DASHBOARD_URL to your dashboard base URL (e.g. https://video-ops-dashboard.apps.grok.bot)." }
if (-not $NodeToken) { throw "Set NODE_TOKEN to the vk_node token from the dashboard seed/settings." }

$env:RENDER_REPO_ROOT = $RepoRoot
$env:DASHBOARD_URL = $DashboardUrl
$env:NODE_TOKEN = $NodeToken
# RTX 4050 laptop: single job, angle GL backend for headless Chromium
$env:RENDER_MAX_CONCURRENT = "1"
$env:REMOTION_GL = "angle"

& node ".\node_modules\tsx\dist\cli.mjs" ".\node-client\index.ts" --once
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }