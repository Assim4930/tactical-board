# Periodic health and security check for the Tactical Board app.
# Runs the dependency vulnerability audits and every test (including tests/Feature/SecurityTest.php),
# writes a log to storage/logs/security-check-<date>.log and pops up a message only if something fails.
#
#   powershell -ExecutionPolicy Bypass -File scripts\security-check.ps1          # run now
#   powershell -ExecutionPolicy Bypass -File scripts\security-check.ps1 -Quiet   # no pop-up (scheduled runs)

param([switch]$Quiet)

$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$logDir = Join-Path $root 'storage\logs'
$log = Join-Path $logDir ("security-check-{0:yyyy-MM-dd}.log" -f (Get-Date))
$failed = @()

function Invoke-Check([string]$name, [scriptblock]$command) {
    Add-Content -Path $log -Encoding utf8 -Value "`n=== $name ==="
    $output = & $command 2>&1 | Out-String
    $ok = $LASTEXITCODE -eq 0
    Add-Content -Path $log -Encoding utf8 -Value $output.Trim()
    Add-Content -Path $log -Encoding utf8 -Value ($(if ($ok) { "-> OK" } else { "-> FAILED (exit $LASTEXITCODE)" }))
    if (-not $ok) { $script:failed += $name }
}

Set-Content -Path $log -Encoding utf8 -Value ("Tactical Board security check - {0:yyyy-MM-dd HH:mm}" -f (Get-Date))

Invoke-Check 'PHP packages: known vulnerabilities (composer audit)' { composer audit --no-interaction }
Invoke-Check 'JS packages: known vulnerabilities (npm audit)' { npm audit --audit-level=moderate }
Invoke-Check 'Server tests incl. security tests (php artisan test)' { php artisan test }
Invoke-Check 'Editor tests (vitest)' { npx vitest run }
Invoke-Check 'Debug mode must be off outside local' {
    $envFile = Get-Content (Join-Path $root '.env') -ErrorAction SilentlyContinue
    $appEnv = ($envFile | Where-Object { $_ -match '^APP_ENV=' }) -replace '^APP_ENV=', ''
    $debug = ($envFile | Where-Object { $_ -match '^APP_DEBUG=' }) -replace '^APP_DEBUG=', ''
    "APP_ENV=$appEnv"
    if ($appEnv -ne 'local' -and $debug -eq 'true') { "APP_DEBUG is on outside local!"; $global:LASTEXITCODE = 1 } else { $global:LASTEXITCODE = 0 }
}

$summary = if ($failed.Count -eq 0) { 'RESULT: all checks passed' } else { "RESULT: FAILED -> $($failed -join '; ')" }
Add-Content -Path $log -Encoding utf8 -Value "`n$summary"
Set-Content -Path (Join-Path $logDir 'security-check-latest.txt') -Encoding utf8 -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm')  $summary  ($log)"
Write-Output $summary

# Keep the last 30 days of logs.
Get-ChildItem $logDir -Filter 'security-check-*.log' | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-30) } | Remove-Item -Force

if ($failed.Count -gt 0) {
    if (-not $Quiet) {
        Add-Type -AssemblyName System.Windows.Forms
        [void][System.Windows.Forms.MessageBox]::Show("Tactical Board check failed:`n- $($failed -join "`n- ")`n`nLog: $log", 'Tactical Board security check', 'OK', 'Warning')
    }
    exit 1
}
exit 0
