$ErrorActionPreference = "Stop"

$workspace = Split-Path -Parent $PSScriptRoot
$services = @(
  @{
    Name = "EduSphere Backend"
    Directory = Join-Path $workspace "Eduspehere-Backend-main"
    Port = 3000
    Command = "npm.cmd run dev"
  },
  @{
    Name = "EduSphere School Dashboard"
    Directory = Join-Path $workspace "Eduspehere-School-Dashboard-main"
    Port = 5173
    Command = "npm.cmd run dev"
  },
  @{
    Name = "EduSphere Student Dashboard"
    Directory = Join-Path $workspace "Eduspehere-Student-Dashboard-main"
    Port = 5174
    Command = "npm.cmd run dev"
  }
)

function Test-Port {
  param([int]$Port)
  $client = [System.Net.Sockets.TcpClient]::new()
  try {
    $result = $client.BeginConnect("127.0.0.1", $Port, $null, $null)
    if (-not $result.AsyncWaitHandle.WaitOne(500)) { return $false }
    $client.EndConnect($result)
    return $client.Connected
  } catch {
    return $false
  } finally {
    $client.Dispose()
  }
}

Write-Host ""
Write-Host "EduSphere local launcher" -ForegroundColor Cyan
Write-Host "========================" -ForegroundColor DarkCyan

if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) {
  throw "Node.js is not installed or is not available on PATH."
}
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
  throw "npm is not installed or is not available on PATH."
}

Write-Host "Node: $(node.exe --version)" -ForegroundColor DarkGray
Write-Host "npm:  $(npm.cmd --version)" -ForegroundColor DarkGray

if (Get-Command pg_isready.exe -ErrorAction SilentlyContinue) {
  & pg_isready.exe | Out-Host
  if ($LASTEXITCODE -ne 0) {
    throw "PostgreSQL is not accepting connections on port 5432. Start the PostgreSQL service first."
  }
} else {
  Write-Warning "pg_isready was not found. The backend will report any database connection problem."
}

foreach ($service in $services) {
  if (-not (Test-Path -LiteralPath $service.Directory -PathType Container)) {
    throw "Missing project directory: $($service.Directory)"
  }
  if (-not (Test-Path -LiteralPath (Join-Path $service.Directory ".env") -PathType Leaf)) {
    throw "$($service.Name) is missing its .env file."
  }
  if (-not (Test-Path -LiteralPath (Join-Path $service.Directory "node_modules") -PathType Container)) {
    Write-Host "Installing dependencies for $($service.Name)..." -ForegroundColor Yellow
    & npm.cmd ci --prefix $service.Directory
    if ($LASTEXITCODE -ne 0) { throw "Dependency installation failed for $($service.Name)." }
  }
}

foreach ($service in $services) {
  if (Test-Port -Port $service.Port) {
    Write-Host "Already running: $($service.Name) on port $($service.Port)" -ForegroundColor Green
    continue
  }

  $terminalCommand = "title $($service.Name) && cd /d `"$($service.Directory)`" && $($service.Command)"
  Start-Process -FilePath "cmd.exe" -ArgumentList @("/k", $terminalCommand)
  Write-Host "Starting: $($service.Name) on port $($service.Port)" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Waiting for services..." -ForegroundColor Cyan
$failed = @()
foreach ($service in $services) {
  $ready = $false
  for ($attempt = 0; $attempt -lt 60 -and -not $ready; $attempt++) {
    Start-Sleep -Milliseconds 500
    $ready = Test-Port -Port $service.Port
  }
  if ($ready) {
    Write-Host "[READY] $($service.Name)" -ForegroundColor Green
  } else {
    Write-Host "[FAILED] $($service.Name)" -ForegroundColor Red
    $failed += $service.Name
  }
}

Write-Host ""
Write-Host "Backend:          http://localhost:3000" -ForegroundColor White
Write-Host "School dashboard: http://localhost:5173" -ForegroundColor White
Write-Host "Student portal:   http://localhost:5174" -ForegroundColor White
Write-Host ""

if ($failed.Count -gt 0) {
  throw "One or more services did not become ready: $($failed -join ', '). Check their terminal windows."
}

Write-Host "All EduSphere services are running. You may close this launcher window." -ForegroundColor Green
