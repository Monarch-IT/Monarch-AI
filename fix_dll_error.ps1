# Install Visual C++ Redistributable (fixes TaskDialogIndirect error)

Write-Host "Downloading Visual C++ Redistributable..." -ForegroundColor Cyan

$vcRedistUrl = "https://aka.ms/vs/17/release/vc_redist.x64.exe"
$vcRedistPath = "$env:TEMP\vc_redist.x64.exe"

try {
    Invoke-WebRequest -Uri $vcRedistUrl -OutFile $vcRedistPath
    Write-Host "Installing Visual C++ Redistributable..." -ForegroundColor Yellow
    Start-Process -FilePath $vcRedistPath -ArgumentList "/install", "/quiet", "/norestart" -Wait
    Write-Host "✅ Visual C++ Redistributable installed successfully!" -ForegroundColor Green
    Remove-Item $vcRedistPath -Force
} catch {
    Write-Host "❌ Failed to install: $_" -ForegroundColor Red
}

Write-Host "`nPlease restart Monarch AI application." -ForegroundColor Cyan
