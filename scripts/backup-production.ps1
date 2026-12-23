
$ErrorActionPreference = "Stop"

$sshHost = "railway-dipali-telecom"
$remoteFile = "/data/dipali-telecom-db.json"

$backupDir = Join-Path $env:USERPROFILE "DipaliTelecom-Backups"
$secureRoot = Join-Path $env:LOCALAPPDATA "DipaliTelecomBackup"

$keyDir = Join-Path $secureRoot "keys"
$publicKey = Join-Path $keyDir "backup-public-key.txt"
$privateKey = Join-Path $keyDir "backup-private-key.txt"

$retentionDays = 30
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss-fff"

$workRoot = Join-Path $secureRoot "work"
$workDir = Join-Path $workRoot "DipaliBackup-$timestamp-$([guid]::NewGuid())"

$tempFile = Join-Path $workDir "dipali-telecom-db.json"
$restoredFile = Join-Path $workDir "verified-db.json"

$archive = Join-Path $backupDir "production-db-$timestamp.age"
$pendingArchive = "$archive.pending"
$logFile = Join-Path $backupDir "backup.log"

$sshOptions = @(
    "-o", "BatchMode=yes",
    "-o", "StrictHostKeyChecking=yes",
    "-o", "ConnectTimeout=15"
)

New-Item -ItemType Directory -Path $backupDir -Force | Out-Null

function Write-BackupLog {
    param([string]$Message)

    $entry = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') | $Message"
    Add-Content -LiteralPath $logFile -Value $entry
    Write-Host $entry
}

function Get-RemoteHash {
    $result = & ssh @sshOptions $sshHost "sha256sum $remoteFile"

    if ($LASTEXITCODE -ne 0) {
        throw "Remote SHA256 check failed."
    }

    $hash = (($result | Select-Object -Last 1) -split "\s+")[0]

    if ($hash -notmatch "^[a-fA-F0-9]{64}$") {
        throw "Invalid remote SHA256 response."
    }

    return $hash
}

$exitCode = 1
$lockAcquired = $false
$workCreated = $false
$pendingCreated = $false

$mutex = [System.Threading.Mutex]::new(
    $false,
    "Global\DipaliTelecomProductionBackup"
)

try {
    try {
        $lockAcquired = $mutex.WaitOne(0)
    }
    catch [System.Threading.AbandonedMutexException] {
        $lockAcquired = $true
    }

    if (-not $lockAcquired) {
        throw "Another backup is already running."
    }

    Write-BackupLog "START: Production backup"

    $env:Path = [Environment]::GetEnvironmentVariable(
        "Path", "Machine"
    ) + ";" + [Environment]::GetEnvironmentVariable(
        "Path", "User"
    )

    $ageExe = (Get-Command age.exe -ErrorAction Stop).Source
    $keygenExe = (Get-Command age-keygen.exe -ErrorAction Stop).Source

    foreach ($file in @($publicKey, $privateKey)) {
        if (-not (Test-Path -LiteralPath $file -PathType Leaf)) {
            throw "Required encryption key file missing."
        }
    }

    if (-not (Test-Path -LiteralPath $workRoot -PathType Container)) {
        throw "Secure working directory missing."
    }

    $recipient = (Get-Content -LiteralPath $publicKey -Raw).Trim()

    $derivedRecipient = & $keygenExe -y $privateKey

    if ($LASTEXITCODE -ne 0) {
        throw "Private key validation failed."
    }

    if ($recipient -cne "$derivedRecipient".Trim()) {
        throw "Public and private keys do not match."
    }

    Write-BackupLog "PASS: Encryption keys verified"

    New-Item -ItemType Directory -Path $workDir | Out-Null
    $workCreated = $true

    $beforeHash = Get-RemoteHash

    & scp @sshOptions "${sshHost}:${remoteFile}" $tempFile

    if ($LASTEXITCODE -ne 0) {
        throw "Production database download failed."
    }

    Write-BackupLog "PASS: Production database downloaded"

    $localHash = (
        Get-FileHash -LiteralPath $tempFile -Algorithm SHA256
    ).Hash

    $afterHash = Get-RemoteHash

    if (($beforeHash -ne $localHash) -or
        ($afterHash -ne $localHash)) {
        throw "SHA256 mismatch or database changed during backup."
    }

    Write-BackupLog "PASS: SHA256 integrity verified"

    $database = Get-Content -LiteralPath $tempFile -Raw |
        ConvertFrom-Json -ErrorAction Stop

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

    $database = $null

    Write-BackupLog "PASS: JSON structure verified"

    if ((Test-Path -LiteralPath $pendingArchive) -or
        (Test-Path -LiteralPath $archive)) {
        throw "Backup destination already exists."
    }

    $pendingCreated = $true

    & $ageExe -r $recipient -o $pendingArchive $tempFile

    if ($LASTEXITCODE -ne 0) {
        throw "Age encryption failed."
    }

    Write-BackupLog "PASS: Age encrypted backup created"

    & $ageExe -d -i $privateKey -o $restoredFile $pendingArchive

    if ($LASTEXITCODE -ne 0) {
        throw "Age decryption verification failed."
    }

    $restoredHash = (
        Get-FileHash -LiteralPath $restoredFile -Algorithm SHA256
    ).Hash

    if ($restoredHash -ne $localHash) {
        throw "Decrypted backup SHA256 mismatch."
    }

    Write-BackupLog "PASS: Decryption and SHA256 verified"

    Move-Item -LiteralPath $pendingArchive -Destination $archive

    $pendingCreated = $false

    Remove-Item -LiteralPath $workDir -Recurse -Force
    $workCreated = $false

    Write-BackupLog "PASS: Temporary plaintext files removed"

    $expiryDate = (Get-Date).AddDays(-$retentionDays)

    Get-ChildItem -LiteralPath $backupDir -File |
        Where-Object {
            $_.Name -match "^production-db-\d{8}-\d{6}-\d{3}\.age$" -and
            $_.LastWriteTime -lt $expiryDate -and
            $_.Name -ne (Split-Path -Path $archive -Leaf)
        } |
        ForEach-Object {
            Remove-Item -LiteralPath $_.FullName -ErrorAction Stop
            Write-BackupLog "RETENTION: Removed $($_.Name)"
        }

    Write-BackupLog "SUCCESS: Production backup completed"
    Write-BackupLog "Archive: $archive"

    $exitCode = 0
}
catch {
    Write-BackupLog "FAILED: $($_.Exception.Message)"
}
finally {
    try {
        if ($workCreated -and (Test-Path -LiteralPath $workDir)) {
            Remove-Item -LiteralPath $workDir -Recurse -Force
        }

        if ($pendingCreated -and (Test-Path -LiteralPath $pendingArchive)) {
            Remove-Item -LiteralPath $pendingArchive -Force
        }
    }
    catch {
        $exitCode = 1
        Write-BackupLog "FAILED: Temporary file cleanup failed"
    }
    finally {
        if ($lockAcquired) {
            $mutex.ReleaseMutex()
        }

        $mutex.Dispose()
    }
}

exit $exitCode
