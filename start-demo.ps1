# One-click launcher for EcoBite Task 4 Demo (Spring Boot Backend + React Vite Frontend)
$ErrorActionPreference = "Stop"

# Auto-detect JDK if not already on PATH
if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
    $jdk = Get-ChildItem "$env:USERPROFILE\.jdks" -Directory -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($jdk) {
        $env:JAVA_HOME = $jdk.FullName
        $env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
    }
}

$gradleCmd = Get-Command gradle -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source
if (-not $gradleCmd) {
    $gradleCmd = Get-ChildItem "$env:USERPROFILE\.gradle\wrapper\dists" -Recurse -Filter "gradle.bat" -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName
}

if (-not $gradleCmd) {
    Write-Error "Gradle not found. Install Gradle or run from IntelliJ IDEA."
}

Write-Host "Starting EcoBite Spring Boot backend on http://localhost:8080 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend'; `$env:JAVA_HOME='$env:JAVA_HOME'; `$env:PATH='`$env:JAVA_HOME\bin;' + `$env:PATH; & '$gradleCmd' bootRun"

Write-Host "Starting EcoBite React frontend on http://localhost:5173 ..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\frontend'; npm run dev"

Write-Host "Demo starting! Open http://localhost:5173 once both servers finish booting." -ForegroundColor Cyan
