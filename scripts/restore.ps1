param(
  [Parameter(Mandatory=$true)]
  [string]$BackupFile
)

if (-not (Test-Path $BackupFile)) {
  Write-Error "Backup file not found: $BackupFile"
  exit 1
}

Write-Host "Restoring PostgreSQL database from $BackupFile..."
psql $env:DATABASE_URL -f $BackupFile
if ($LASTEXITCODE -eq 0) {
  Write-Host "Restore completed."
} else {
  Write-Error "Restore failed with exit code $LASTEXITCODE"
}

