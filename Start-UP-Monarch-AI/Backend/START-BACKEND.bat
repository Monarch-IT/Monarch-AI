@echo off
echo ========================================
echo Monarch AI Backend Server
echo ========================================
echo.

cd /d %~dp0

if not exist "node_modules" (
    echo Installing dependencies...
    call npm install
    echo.
)

echo Starting Monarch AI Backend...
echo Server will run on http://localhost:3000
echo.
echo Press Ctrl+C to stop the server
echo.

call npm start
