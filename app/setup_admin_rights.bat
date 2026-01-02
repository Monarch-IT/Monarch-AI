@echo off
set "EXE_PATH=D:\Projects\Monarch-AI\app\src-tauri\target\debug\monarch-ai.exe"
echo Setting RunAsAdmin flag for %EXE_PATH%...

:: Add registry key to always run as administrator
reg add "HKCU\Software\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Layers" /v "%EXE_PATH%" /t REG_SZ /d "~ RUNASADMIN" /f

if %ERRORLEVEL% EQU 0 (
    echo [SUCCESS] Monarch AI is now set to run as Administrator.
) else (
    echo [ERROR] Failed to set registry key. Please run this script as Administrator.
)
pause
