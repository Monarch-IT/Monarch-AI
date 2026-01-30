# Monarch-AI Build Script
# Automatically copies installers to correct folders

Write-Host "Building Monarch-AI..." -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan

# Paths
$ProjectRoot = "d:\Programmer\Projects\Monarch-AI"
$BuildOutput = "$ProjectRoot\app\src-tauri\target\release"
$TargetFolder = "$ProjectRoot\Start-UP-Monarch-AI"

# 1. Run build
Write-Host "`nBuilding Tauri application..." -ForegroundColor Yellow
Set-Location "$ProjectRoot\app"
npm run tauri build

if ($LASTEXITCODE -ne 0) {
    Write-Host "Build failed!" -ForegroundColor Red
    exit 1
}

Write-Host "Build completed successfully!" -ForegroundColor Green

# 2. Create folder structure
Write-Host "`nCreating folder structure..." -ForegroundColor Yellow
New-Item -ItemType Directory -Path "$TargetFolder\Installer" -Force | Out-Null
New-Item -ItemType Directory -Path "$TargetFolder\Set-UP" -Force | Out-Null

# 3. Copy installers
Write-Host "`nCopying installers..." -ForegroundColor Yellow

# NSIS Installer
$NsisSource = "$BuildOutput\bundle\nsis\Monarch AI_1.0.0_x64-setup.exe"
$NsisTarget = "$TargetFolder\Installer\Monarch-AI-Installer.exe"
if (Test-Path $NsisSource) {
    Copy-Item -Path $NsisSource -Destination $NsisTarget -Force
    Write-Host "  [OK] NSIS installer copied" -ForegroundColor Green
}
else {
    Write-Host "  [WARN] NSIS installer not found" -ForegroundColor Yellow
}

# MSI Installer
$MsiSource = "$BuildOutput\bundle\msi\Monarch AI_1.0.0_x64_en-US.msi"
$MsiTarget = "$TargetFolder\Installer\Monarch-AI-Installer.msi"
if (Test-Path $MsiSource) {
    Copy-Item -Path $MsiSource -Destination $MsiTarget -Force
    Write-Host "  [OK] MSI installer copied" -ForegroundColor Green
}
else {
    Write-Host "  [WARN] MSI installer not found" -ForegroundColor Yellow
}

# Portable EXE
$PortableSource = "$BuildOutput\monarch-ai.exe"
$PortableTarget = "$TargetFolder\Set-UP\Monarch-AI.exe"
if (Test-Path $PortableSource) {
    Copy-Item -Path $PortableSource -Destination $PortableTarget -Force
    Write-Host "  [OK] Portable exe copied" -ForegroundColor Green
}
else {
    Write-Host "  [WARN] Portable exe not found" -ForegroundColor Yellow
}

# 4. Summary
Write-Host "`nBuild complete!" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host "Installers saved to:" -ForegroundColor White
Write-Host "  $TargetFolder\Installer" -ForegroundColor Gray
Write-Host "  $TargetFolder\Set-UP" -ForegroundColor Gray
