$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$Port = 1420
$AppUrl = "http://127.0.0.1:$Port"

# 1. If a compiled native desktop binary exists (Electron or Tauri), launch it directly.
$NativeCandidates = @(
    (Join-Path $ProjectRoot 'release\win-unpacked\Dry-Pen.exe'),
    (Join-Path $ProjectRoot 'src-tauri\target\release\dry-pen.exe')
)
foreach ($NativeExe in $NativeCandidates) {
    if (Test-Path $NativeExe) {
        Start-Process -FilePath $NativeExe -WorkingDirectory (Split-Path -Parent $NativeExe)
        exit 0
    }
}

# 2. Check if Dry-Pen is already being served on port 1420.
function Test-ServerReady {
    param([string]$Url)
    try {
        $req = [System.Net.WebRequest]::Create($Url)
        $req.Timeout = 800
        $resp = $req.GetResponse()
        $resp.Close()
        return $true
    } catch {
        return $false
    }
}

if (-not (Test-ServerReady -Url $AppUrl)) {
    $DistIndex = Join-Path $ProjectRoot 'dist\index.html'
    if (Test-Path $DistIndex) {
        $ServerCmd = "/c npm run preview -- --port $Port --host 127.0.0.1 --strictPort"
    } else {
        $ServerCmd = "/c npm run dev -- --port $Port --host 127.0.0.1"
    }

    Start-Process -FilePath 'cmd.exe' `
        -ArgumentList $ServerCmd `
        -WorkingDirectory $ProjectRoot `
        -WindowStyle Hidden

    # Wait up to 15 seconds for server startup
    $deadline = (Get-Date).AddSeconds(15)
    while ((Get-Date) -lt $deadline) {
        if (Test-ServerReady -Url $AppUrl) { break }
        Start-Sleep -Milliseconds 250
    }
}

# 3. Open in a clean standalone desktop app window (Chrome or Edge --app mode).
$BrowserCandidates = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
    "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
)

$BrowserExe = $BrowserCandidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

if ($BrowserExe) {
    $ProfileDir = Join-Path $env:LOCALAPPDATA 'DryPenAppProfile'
    Start-Process -FilePath $BrowserExe -ArgumentList @(
        "--app=$AppUrl",
        "--window-size=1440,860",
        "--user-data-dir=$ProfileDir"
    )
} else {
    Start-Process $AppUrl
}
