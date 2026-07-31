$voices = @('female', 'male')
$letters = [char[]](65..90 | ForEach-Object { [char]$_ })
$failed = @()
foreach ($voice in $voices) { foreach ($letter in $letters) { $file = Join-Path $PSScriptRoot "..\public\audio\letters\$voice\letter_$($letter.ToString().ToLower())_$voice.ogg"; if (-not (Test-Path $file)) { $failed += $file } } }
if ($failed.Count -gt 0) { $failed | ForEach-Object { Write-Error "Missing audio: $_" }; exit 1 }
Write-Output "PASS: 26/26 letter files found for female and male voices."
