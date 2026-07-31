param([switch]$Once)
$script = Join-Path $PSScriptRoot 'agent-watch.ps1'
if ($Once) { & $script -Once; exit $LASTEXITCODE }
Start-Process powershell -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File',$script -WindowStyle Hidden
Write-Output 'Letter Bingo agent watcher started. Use scripts/agent-watch.ps1 -Once for a single safe check.'
