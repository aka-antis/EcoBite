# One-click launcher for EcoBite Task 4 Demo (Spring Boot Backend + React Vite Frontend)
$ErrorActionPreference = "Stop"

function Get-JavaMajorVersion {
    param([string]$JavaExe)
    if (-not $JavaExe -or -not (Test-Path $JavaExe)) { return 0 }
    try {
        $prevPref = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        $verOut = & $JavaExe -version 2>&1 | Out-String
        $ErrorActionPreference = $prevPref
        if ($verOut -match 'version "1\.(\d+)') { return [int]$Matches[1] }
        if ($verOut -match 'version "(\d+)') { return [int]$Matches[1] }
    } catch {}
    return 0
}

function Find-CompatibleJdk {
    $candidates = @()
    if ($env:JAVA_HOME -and (Test-Path "$env:JAVA_HOME\bin\java.exe")) {
        $v = Get-JavaMajorVersion "$env:JAVA_HOME\bin\java.exe"
        if ($v -ge 21 -and $v -le 25) { return $env:JAVA_HOME }
        if ($v -ge 21) { $candidates += [PSCustomObject]@{ Path = $env:JAVA_HOME; Version = $v } }
    }

    $searchRoots = @(
        "C:\Program Files\Eclipse Adoptium",
        "C:\Program Files\Java",
        "$env:USERPROFILE\.jdks"
    )
    foreach ($root in $searchRoots) {
        if (Test-Path $root) {
            Get-ChildItem $root -Directory -ErrorAction SilentlyContinue | ForEach-Object {
                $javaExe = Join-Path $_.FullName "bin\java.exe"
                if (Test-Path $javaExe) {
                    $v = Get-JavaMajorVersion $javaExe
                    if ($v -ge 21) {
                        $candidates += [PSCustomObject]@{ Path = $_.FullName; Version = $v }
                    }
                }
            }
        }
    }

    # Prefer LTS JDK 21 or 25 first for maximum Gradle compatibility, otherwise any JDK 21+
    $preferred = $candidates | Where-Object { $_.Version -eq 21 } | Select-Object -First 1
    if (-not $preferred) { $preferred = $candidates | Where-Object { $_.Version -eq 25 } | Select-Object -First 1 }
    if (-not $preferred) { $preferred = $candidates | Sort-Object Version | Select-Object -First 1 }
    if ($preferred) { return $preferred.Path }
    return $null
}

$selectedJdk = Find-CompatibleJdk
if (-not $selectedJdk) {
    Write-Error "No JDK 21+ found. Install JDK 21 or JDK 25 and re-run."
}
$env:JAVA_HOME = $selectedJdk
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
Write-Host "Using JDK: $env:JAVA_HOME" -ForegroundColor DarkGray

# Prefer local Gradle wrapper, then global gradle, then cached wrapper dists
$gradleCmd = Join-Path $PSScriptRoot "backend\gradlew.bat"
if (-not (Test-Path $gradleCmd)) {
    $gradleCmd = Get-Command gradle -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source
}
if (-not $gradleCmd) {
    $gradleCmd = Get-ChildItem "$env:USERPROFILE\.gradle\wrapper\dists" -Recurse -Filter "gradle.bat" -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $gradleCmd) {
    Write-Error "Gradle not found. Install Gradle or run from IntelliJ IDEA."
}

# Pick port 8080 if free, otherwise auto-select next available port (e.g. 8081)
$backendPort = if ($env:SERVER_PORT) { [int]$env:SERVER_PORT } else { 8080 }
while (Get-NetTCPConnection -LocalPort $backendPort -State Listen -ErrorAction SilentlyContinue) {
    Write-Host "Port $backendPort is already in use on this machine; trying $($backendPort + 1)..." -ForegroundColor Yellow
    $backendPort++
}

# Ensure frontend dependencies are installed
if (-not (Test-Path (Join-Path $PSScriptRoot "frontend\node_modules"))) {
    Write-Host "Installing frontend dependencies (npm install)..." -ForegroundColor Yellow
    Push-Location (Join-Path $PSScriptRoot "frontend")
    npm install
    Pop-Location
}

Write-Host "Starting EcoBite Spring Boot backend on http://localhost:$backendPort ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend'; `$env:JAVA_HOME='$env:JAVA_HOME'; `$env:PATH='`$env:JAVA_HOME\bin;' + `$env:PATH; `$env:SERVER_PORT='$backendPort'; & '$gradleCmd' bootRun"

Write-Host "Starting EcoBite React frontend on http://localhost:5173 (proxying API to http://localhost:$backendPort) ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\frontend'; `$env:VITE_BACKEND_URL='http://localhost:$backendPort'; npm run dev"

Write-Host "Demo starting! Open http://localhost:5173 once both servers finish booting." -ForegroundColor Cyan
