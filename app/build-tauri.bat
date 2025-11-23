@echo off
echo ========================================
echo Monarch AI - Tauri Build Script
echo ========================================
echo.

set PATH=D:\Tools\cargo\bin;%PATH%
set RUSTUP_HOME=D:\Tools\rustup
set CARGO_HOME=D:\Tools\cargo

cd /d d:\Projects\Monarch-AI\app

echo Installing dependencies...
call npm install

echo Building React Frontend...
call npm run build

echo Building Tauri application...
echo This may take 5-10 minutes on first build...
echo.

call npx -y @tauri-apps/cli build

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ========================================
    echo Build successful!
    echo ========================================
    echo.
    echo Copying files to Start-UP folder...
    
    if not exist "..\Start-UP-Monarch-AI\Tauri" mkdir "..\Start-UP-Monarch-AI\Tauri"
    
    xcopy /Y "src-tauri\target\release\monarch-ai.exe" "..\Start-UP-Monarch-AI\Tauri\"
    xcopy /Y /S "src-tauri\target\release\bundle\nsis\*.exe" "..\Start-UP-Monarch-AI\Tauri\"
    
    echo.
    echo Done! Files copied to Start-UP-Monarch-AI\Tauri\
    echo.
) else (
    echo.
    echo Build failed! Check errors above.
    echo.
)

pause
