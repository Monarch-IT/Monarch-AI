# Build both versions
cd frontend

# Save original files
Copy-Item package.json package-local.json
Copy-Item vite.config.ts vite.config.local.ts

# Build local version
Write-Host "Building Monarch-AI (Local version)..." -ForegroundColor Green
npm run build

# Build web mirror version
Write-Host "`nBuilding Monarch-AI-Web (Web mirror)..." -ForegroundColor Green
Copy-Item package-web.json package.json -Force
Copy-Item vite.config.web.ts vite.config.ts -Force
npm run build

# Restore original files
Copy-Item package-local.json package.json -Force
Copy-Item vite.config.local.ts vite.config.ts -Force

# Cleanup temp files
Remove-Item package-local.json
Remove-Item vite.config.local.ts

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "Build Complete!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Local version: release\Monarch-AI-Setup-1.0.0.exe" -ForegroundColor Yellow
Write-Host "Web version: release-web\Monarch-AI-Web-Setup-1.0.0.exe" -ForegroundColor Yellow
Write-Host "========================================`n" -ForegroundColor Cyan
