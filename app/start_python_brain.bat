@echo off
REM Monarch AI - Python Intelligence Service Launcher
echo ========================================
echo   MONARCH AI - Python Brain Launcher
echo ========================================
echo.

cd /d "%~dp0src-tauri\resources\python"

echo Starting Python AI Service...
echo Press Ctrl+C to stop.
echo.

python ai_service.py

pause
