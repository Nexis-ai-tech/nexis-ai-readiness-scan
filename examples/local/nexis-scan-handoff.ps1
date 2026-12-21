# Manual local run: one scan, a dated JSON file and a handoff draft, kept on this machine only.
# Usage: .\nexis-scan-handoff.ps1 <hostname> --consent [--deployed-at <UTC time> --before <earlier.json>]
# Nothing is scheduled or installed. Without --consent nothing is sent (the CLI refuses).
param([Parameter(Mandatory = $true, Position = 0)][string]$Hostname, [Parameter(ValueFromRemainingArguments = $true)][string[]]$Rest)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$cli = Join-Path $PSScriptRoot '..\..\bin\nexis-scan.mjs'
& node $cli validate $Hostname | Out-Null
if ($LASTEXITCODE -ne 0) { & node $cli validate $Hostname; exit 2 }
$dir = Join-Path '.\nexis-scan-records' $Hostname
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ')
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$json = Join-Path $dir "$stamp.json"
& node $cli scan $Hostname --out $json @Rest
$code = $LASTEXITCODE
if ($code -eq 2) { Remove-Item $dir, '.\nexis-scan-records' -ErrorAction SilentlyContinue; exit 2 }
if ($code -eq 0 -or $code -eq 1) {
  $draft = Join-Path $dir "$stamp.handoff.txt"
  # The tool writes UTF-8 itself; Out-File keeps that encoding for the draft.
  & node $cli handoff $json @Rest | Out-File -Encoding utf8 $draft
  if ($LASTEXITCODE -ne 0) { Write-Warning 'The handoff draft could not be written.'; exit 5 }
  Write-Host "Draft: $draft (keep it local until the site owner approves sharing)"
} else { Write-Warning "No measurement (exit code $code). Details: $json" }
exit $code
