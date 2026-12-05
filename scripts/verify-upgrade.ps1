param(
  [Parameter(Mandatory = $true)]
  [string]$BackupPath,
  [string]$ExePath = ''
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $BackupPath)) {
  throw "No se encontró el archivo de respaldo: $BackupPath"
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$tempDir = Join-Path ([System.IO.Path]::GetTempPath()) ("pos-upgrade-check-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $tempDir | Out-Null

try {
  $srcItem = Get-Item -LiteralPath $BackupPath
  $tempDb = Join-Path $tempDir $srcItem.Name
  Copy-Item -LiteralPath $BackupPath -Destination $tempDb -Force
  foreach ($sidecar in @('-wal', '-shm')) {
    $sidePath = "$BackupPath$sidecar"
    if (Test-Path -LiteralPath $sidePath) {
      Copy-Item -LiteralPath $sidePath -Destination "$tempDb$sidecar" -Force
    }
  }

  Write-Host "Copia temporal lista en: $tempDb (respaldo original intacto)"
  $exitCode = 0
  if ($ExePath -and (Test-Path -LiteralPath $ExePath)) {
    $outLog = Join-Path $tempDir 'stdout.txt'
    $errLog = Join-Path $tempDir 'stderr.txt'
    $proc = Start-Process -FilePath $ExePath -ArgumentList @('--verify-db', $tempDb) -Wait -PassThru -WindowStyle Hidden -RedirectStandardOutput $outLog -RedirectStandardError $errLog
    if (Test-Path $outLog) { Get-Content $outLog | ForEach-Object { Write-Host $_ } }
    if (Test-Path $errLog) { Get-Content $errLog | ForEach-Object { Write-Warning $_ } }
    $exitCode = $proc.ExitCode
  } else {
    Push-Location $repoRoot
    try {
      cargo run --manifest-path src-tauri/Cargo.toml -- --verify-db $tempDb
      $exitCode = if ($null -eq $LASTEXITCODE) { 0 } else { $LASTEXITCODE }
    } finally {
      Pop-Location
    }
  }
  if ($exitCode -ne 0) {
    throw "La verificación de actualización falló con código $exitCode"
  }
  Write-Host "Actualización verificada sin pérdida de datos ni errores de integridad."
} finally {
  if (Test-Path -LiteralPath $tempDir) {
    Remove-Item -LiteralPath $tempDir -Recurse -Force -ErrorAction SilentlyContinue
  }
}
