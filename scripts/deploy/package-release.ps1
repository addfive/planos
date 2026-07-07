$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$releaseDir = Join-Path $root "release"
$stagingDir = Join-Path $releaseDir "planos"
$zipPath = Join-Path $releaseDir "planos-release.zip"

if (Test-Path $stagingDir) {
  Remove-Item -LiteralPath $stagingDir -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $stagingDir | Out-Null

$excludeDirs = @(
  ".git",
  ".next",
  "node_modules",
  "release",
  ".agents",
  ".codex"
)

$excludeFiles = @(
  ".env",
  ".env.local",
  ".env.production",
  "dev.db",
  "dev.db-journal",
  "prod.db",
  "prod.db-journal",
  "tsconfig.tsbuildinfo",
  "dev-server.log",
  "dev-server.err.log"
)

Get-ChildItem -LiteralPath $root -Force | ForEach-Object {
  if ($excludeDirs -contains $_.Name -or $excludeFiles -contains $_.Name) {
    return
  }

  Copy-Item -LiteralPath $_.FullName -Destination $stagingDir -Recurse -Force
}

if (Test-Path $zipPath) {
  Remove-Item -LiteralPath $zipPath -Force
}

Compress-Archive -Path (Join-Path $stagingDir "*") -DestinationPath $zipPath -Force
Write-Host "Created $zipPath"
