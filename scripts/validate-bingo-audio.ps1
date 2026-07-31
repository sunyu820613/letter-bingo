$ErrorActionPreference = "Stop"

$ogg = Join-Path $PSScriptRoot "..\public\audio\effects\bingo_mixed_adults.ogg"
$wav = Join-Path $PSScriptRoot "..\public\audio\effects\bingo_mixed_adults.wav"

foreach ($path in @($ogg, $wav)) {
  if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
    throw "Missing Bingo celebration audio: $path"
  }
  if ((Get-Item -LiteralPath $path).Length -le 0) {
    throw "Empty Bingo celebration audio: $path"
  }
}

$oggProbe = & ffprobe -v error -show_entries format=duration -show_entries stream=codec_name,codec_type,sample_rate,channels -of default=noprint_wrappers=1 $ogg
if ($LASTEXITCODE -ne 0 -or $oggProbe -notcontains "codec_name=vorbis") {
  throw "Bingo celebration OGG is not Vorbis"
}
$wavProbe = & ffprobe -v error -show_entries format=duration -show_entries stream=codec_name,codec_type,sample_rate,channels -of default=noprint_wrappers=1 $wav
if ($LASTEXITCODE -ne 0 -or $wavProbe -notcontains "codec_type=audio") {
  throw "Bingo celebration WAV cannot be decoded"
}

$oggProbe
$wavProbe
