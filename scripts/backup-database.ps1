$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot

$source = Join-Path $projectRoot "data\dipali-telecom-db.json"

$backupDir = Join-Path $env:USERPROFILE "Dipali-Telecom-Backups"

$retentionDays = 30

$timestamp = Get-Date -Format "yyyy-MM-dd_HH-mm-ss-fff"

$backupFile = Join-Path $backupDir "dipali-telecom-db-$timestamp.json"

$tempFile = "$backupFile.tmp"

$logFile = Join-Path $backupDir "backup.log"

New-Item -ItemType Directory -Path $backupDir -Force | Out-Null

function Write-BackupLog {
    param([string]$Message)

    $entry = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') | $Message"

    Add-Content -LiteralPath $logFile -Value $entry
    Write-Host $entry
}

try {

    if (-not (Test-Path -LiteralPath $source -PathType Leaf)) {
        throw "Original database file not found."
    }

    Write-BackupLog "START: Database backup"

    $originalHash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash

    Copy-Item -LiteralPath $source -Destination $tempFile

    $backupHash = (Get-FileHash -LiteralPath $tempFile -Algorithm SHA256).Hash

    $afterHash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash

    if (($originalHash -ne $backupHash) -or ($originalHash -ne $afterHash)) {
        throw "Database changed during backup or integrity mismatch. Retry backup."
    }

    $database = Get-Content -LiteralPath $tempFile -Raw | ConvertFrom-Json -ErrorAction Stop

    $requiredSections = @(
        "settings",
        "products",
        "inventoryTransactions",
        "reviews",
        "enquiries",
        "auditLogs"
    )

    foreach ($section in $requiredSections) {
        if ($database.PSObject.Properties.Name -notcontains $section) {
            throw "Missing database section: $section"
        }
    }

    Move-Item -LiteralPath $tempFile -Destination $backupFile

    Write-BackupLog "PASS: SHA256 integrity verified"
    Write-BackupLog "PASS: JSON structure verified"
    Write-BackupLog "SUCCESS: Backup created"

    Write-BackupLog "Backup file: $backupFile"

    $expiryDate = (Get-Date).AddDays(-$retentionDays)

    Get-ChildItem -LiteralPath $backupDir -File -Filter "dipali-telecom-db-*.json" |
        Where-Object {
            $_.LastWriteTime -lt $expiryDate
        } |
        ForEach-Object {
            Remove-Item -LiteralPath $_.FullName -ErrorAction Stop
            Write-BackupLog "RETENTION: Removed $($_.Name)"
        }

    Write-BackupLog "COMPLETE: Backup process finished"

    exit 0

}
catch {

    if (Test-Path -LiteralPath $tempFile) {
        Remove-Item -LiteralPath $tempFile -ErrorAction SilentlyContinue
    }

    Write-BackupLog "FAILED: $($_.Exception.Message)"

    exit 1
}