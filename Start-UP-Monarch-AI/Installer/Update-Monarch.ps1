<#
.SYNOPSIS
Monarch AI Update Manager
Checks for updates from GitHub and manages installation.

.DESCRIPTION
This script fetches the latest releases from Borutoplay/Monarch-AI,
allows the user to select a version, and installs it.
#>

param (
    [string]$RepoOwner = "Borutoplay",
    [string]$RepoName = "Monarch-AI"
)

# Setup visual style
$Host.UI.RawUI.WindowTitle = "Monarch AI - Installer Manager"
Clear-Host
Write-Host "👑 Monarch AI Update Manager" -ForegroundColor Magenta
Write-Host "============================" -ForegroundColor White
Write-Host ""

# 1. Check GitHub API
$url = "https://api.github.com/repos/$RepoOwner/$RepoName/releases"
Write-Host "⏳ Fetching releases from GitHub..." -ForegroundColor Cyan

try {
    $response = Invoke-RestMethod -Uri $url -Method Get -ErrorAction Stop
    
    if ($response.Count -eq 0) {
        Write-Warning "No releases found."
        item
    }

    # 2. Display Menu
    Write-Host "`nAvailable Versions:" -ForegroundColor Yellow
    $i = 1
    foreach ($release in $response) {
        $tag = $release.tag_name
        $date = $release.published_at
        Write-Host "[$i] $tag ($date)"
        $i++
    }
    
    Write-Host ""
    $selection = Read-Host "Select version to install (1-$($response.Count))"
    
    if ($selection -match "^\d+$" -and $selection -ge 1 -and $selection -le $response.Count) {
        $selectedRelease = $response[$selection - 1]
        $tag = $selectedRelease.tag_name
        
        Write-Host "`nSelected: $tag" -ForegroundColor Green
        
        # Find asset (MSI or Exe)
        $asset = $selectedRelease.assets | Where-Object { $_.name -like "*.msi" -or $_.name -like "*.exe" } | Select-Object -First 1
        
        if ($asset) {
            $downloadUrl = $asset.browser_download_url
            $fileName = $asset.name
            $destPath = Join-Path $PWD $fileName
            
            Write-Host "⬇️ Downloading $fileName..." -ForegroundColor Cyan
            Invoke-WebRequest -Uri $downloadUrl -OutFile $destPath
            
            Write-Host "✅ Download complete." -ForegroundColor Green
            
            $confirm = Read-Host "Run installer now? (Y/N)"
            if ($confirm -eq 'Y' -or $confirm -eq 'y') {
                Start-Process $destPath
            }
        } else {
            Write-Error "No installer found for this release."
        }
    } else {
        Write-Error "Invalid selection."
    }

} catch {
    Write-Error "Failed to fetch updates. Check internet connection or API rate limit."
    Write-Host "Error details: $_" -ForegroundColor Red
}

Write-Host "`nPress any key to exit..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
