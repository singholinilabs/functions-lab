# Backup to Cloudflare R2 (bucket singholini-backup)
# (c) 2026 Parminder Singh. All rights reserved.
#
# Copies every file in docs\handoff (and any extra folders named below) to R2.
# Each run goes into its own dated folder in the bucket, so nothing older is replaced.
# It only READS your files. It never deletes, moves or renames anything.
#
# Run it in PowerShell:
#   cd C:\Temp\fl-push
#   git pull
#   powershell -ExecutionPolicy Bypass -File tools\backup\backup-to-r2.ps1
#
# Extra folders (optional), for example the Claude Project docs once saved on the laptop:
#   powershell -ExecutionPolicy Bypass -File tools\backup\backup-to-r2.ps1 -Extra "C:\Temp\project-docs"
#   Several at once, relative to the repo: -Extra site\learn,site\v3\bench,docs\curriculum

param(
  [string]$Repo = "C:\Temp\fl-push",
  [string]$Bucket = "singholini-backup",
  [string[]]$Extra = @()
)

$ErrorActionPreference = "Stop"
$backend = Join-Path $Repo "tools\learn-backend"
if (-not (Test-Path $backend)) { Write-Host "Cannot find $backend . Is the repo at $Repo ?"; exit 1 }

$stamp = Get-Date -Format "yyyy-MM-dd_HHmm"
$folders = @(@{ Path = (Join-Path $Repo "docs\handoff"); Name = "docs-handoff" })
# With -File, PowerShell passes "a,b,c" as one string, so split on commas here.
$Extra = @($Extra | ForEach-Object { $_ -split ',' } | ForEach-Object { $_.Trim() } | Where-Object { $_ })
foreach ($e in $Extra) {
  if ([System.IO.Path]::IsPathRooted($e)) { $folders += @{ Path = $e; Name = (Split-Path $e -Leaf) } }
  else { $folders += @{ Path = (Join-Path $Repo $e); Name = (($e -replace '^[.\\/]+', '') -replace '[\\/]', '-') } }
}

$ok = 0; $bad = 0
Push-Location $backend
try {
  foreach ($f in $folders) {
    if (-not (Test-Path $f.Path)) { Write-Host "Skipped (not found): $($f.Path)"; continue }
    $root = (Resolve-Path $f.Path).Path
    Get-ChildItem -Path $root -File -Recurse | ForEach-Object {
      $rel = $_.FullName.Substring($root.Length).TrimStart('\').Replace('\', '/')
      $key = "$stamp/$($f.Name)/$rel"
      npx wrangler r2 object put "$Bucket/$key" --file "$($_.FullName)" --remote 2>&1 | Out-Null
      if ($LASTEXITCODE -eq 0) { $ok++; Write-Host "OK   $key" } else { $bad++; Write-Host "FAIL $key" }
    }
  }
} finally { Pop-Location }

Write-Host ""
Write-Host "Uploaded: $ok   Failed: $bad   Folder in bucket: $stamp"
Write-Host "To see them: dash.cloudflare.com > R2 Object Storage > $Bucket > folder $stamp"
