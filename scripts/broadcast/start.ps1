param([switch]$NoOpen)
$ErrorActionPreference = 'Stop'
$broadcastRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$broadcastRuntime = Join-Path $broadcastRoot '.broadcast'
$broadcastURL = 'http://127.0.0.1:4466'
if (-not (Test-Path -LiteralPath (Join-Path $broadcastRoot 'dist\index.html'))) {
    throw 'A compilação está ausente. Execute npm run build na pasta do projeto.'
}
New-Item -ItemType Directory -Path $broadcastRuntime -Force | Out-Null
$broadcastAvailable = $false
try {
    $broadcastStatus = Invoke-RestMethod -Uri ($broadcastURL + '/broadcast/status') -TimeoutSec 2
    $broadcastAvailable = [bool]$broadcastStatus.screen
} catch { }
if (-not $broadcastAvailable) {
    $broadcastNode = (Get-Command node.exe -ErrorAction Stop).Source
    Start-Process -FilePath $broadcastNode -ArgumentList @('--import', 'tsx', 'scripts/broadcast/director.ts') -WorkingDirectory $broadcastRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $broadcastRuntime 'director.log') -RedirectStandardError (Join-Path $broadcastRuntime 'director.err.log') | Out-Null
    for ($broadcastAttempt = 0; $broadcastAttempt -lt 15; $broadcastAttempt++) {
        Start-Sleep -Milliseconds 500
        try {
            $broadcastStatus = Invoke-RestMethod -Uri ($broadcastURL + '/broadcast/status') -TimeoutSec 2
            $broadcastAvailable = [bool]$broadcastStatus.screen
            if ($broadcastAvailable) { break }
        } catch { }
    }
    if (-not $broadcastAvailable) { throw ('Não foi possível iniciar o controlador. Veja os registros em ' + $broadcastRuntime) }
}
if (-not $NoOpen) { Start-Process ($broadcastURL + '/controle') }
Write-Output ($broadcastURL + '/controle')
