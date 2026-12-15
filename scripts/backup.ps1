param(
  [string]$BackupDir = ".\backups"
)

if (-not (Test-Path $BackupDir)) {
  New-Item -ItemType Directory -Path $BackupDir | Out-Null
}

$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$outFile = Join-Path $BackupDir "intake_crm_$timestamp.sql"

Write-Host "Creating PostgreSQL backup at $outFile..."
pg_dump $env:DATABASE_URL --no-owner --no-acl -f $outFile
if ($LASTEXITCODE -eq 0) {
  Write-Host "Backup completed: $outFile"
} else {
  Write-Error "Backup failed with exit code $LASTEXITCODE"
}

