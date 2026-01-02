@echo off
:: Monarch AI Admin Permissions Setup
:: This script sets the Monarch AI application to always run as administrator.

set "APP_PATH=%~dp0src-tauri\target\debug\monarch-ai.exe"
set "REG_PATH=HKCU\Software\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Layers"

echo [*] Granting Admin Rights to Monarch AI...
echo [*] Target: %APP_PATH%

:: Add registry key for "Run as Administrator"
reg add "%REG_PATH%" /v "%APP_PATH%" /t REG_SZ /d "~ RUNASADMIN" /f

if %errorlevel% equ 0 (
    echo [OK] Admin rights configured successfully.
) else (
    echo [ERROR] Failed to set registry key. Please run this script as Administrator manually.
)

echo.
echo [!] IMPORTANT: To enable Microhpone and Camera, please ensure:
echo 1. Windows Settings -> Privacy -> Microphone -> "Allow apps to access your microphone" is ON.
echo 2. Windows Settings -> Privacy -> Camera -> "Allow apps to access your camera" is ON.
echo.
pause
