param([switch]$Once, [int]$IntervalMinutes = 10)
$root = Split-Path -Parent $PSScriptRoot; $handoff = Join-Path $root 'handoff.md'; $lock = Join-Path $root '.agent-lock'; $logDir = Join-Path $root 'logs'; $log = Join-Path $logDir 'agent-orchestrator.log'; $watchLock = Join-Path $root '.agent-watch.lock'
New-Item -ItemType Directory -Force $logDir | Out-Null
if (Test-Path $watchLock) { Write-Warning 'A watcher is already active.'; exit 0 }
New-Item -ItemType File -Path $watchLock -ErrorAction Stop | Out-Null
function Write-Log([string]$Message) { $line = "$(Get-Date -Format s) | $Message"; Add-Content -Path $log -Value $line; Write-Output $line }
function Check-Project {
  if (-not (Test-Path $handoff)) { Write-Log 'BLOCKED: handoff.md is missing'; return }
  $content = Get-Content -Raw $handoff; $owner = [regex]::Match($content, '(?m)^- Current Owner: (.+)$').Groups[1].Value; $state = [regex]::Match($content, '(?m)^- (ACTIVE|REVIEW_REQUIRED|HANDOFF_READY|BLOCKED|COMPLETED)$').Groups[1].Value; $age = ((Get-Date) - (Get-Item $handoff).LastWriteTime).TotalMinutes; $agentLock = Test-Path $lock
  $buildState = if (Test-Path (Join-Path $root 'dist')) { 'build-artifact-present' } else { 'build-artifact-missing' }; $testState = if (Test-Path (Join-Path $root 'test-results')) { 'test-results-present' } else { 'test-results-missing' }
  Write-Log "owner=$owner state=$state age=$([math]::Round($age,1))min agent-lock=$agentLock $buildState $testState"
  if ($age -gt 20 -and $state -notin @('COMPLETED','BLOCKED')) { $action = if ($agentLock) { 'TAKEOVER_REQUIRED: read handoff, verify lock owner, then invoke the alternate agent manually.' } elseif ($state -in @('HANDOFF_READY','REVIEW_REQUIRED')) { 'NEXT_ACTION: invoke Claude review after reading handoff.md.' } else { 'NEXT_ACTION: Codex should inspect handoff.md and resume the documented task.' }; Write-Log $action }
}
try { do { Check-Project; if (-not $Once) { Start-Sleep -Seconds ($IntervalMinutes * 60) } } while (-not $Once) } finally { Remove-Item -LiteralPath $watchLock -Force -ErrorAction SilentlyContinue }
