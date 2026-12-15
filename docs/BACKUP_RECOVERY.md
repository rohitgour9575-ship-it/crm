# Backup & Recovery Guide

## Automated Backup
Run `scripts/backup.ps1` (Windows) with `DATABASE_URL` set in your environment:
```powershell
.\scripts\backup.ps1 -BackupDir "D:\Backups\intake-crm"
```

## Restore
```powershell
.\scripts\restore.ps1 -BackupFile "D:\Backups\intake-crm\intake_crm_20261212_000000.sql"
```

## Retention Schedule
- Daily automated PostgreSQL dumps retained for 30 days.
- Monthly snapshots retained for 5+ years per SEBI Research Analyst compliance requirements.

