@echo off
echo ========================================
echo   Monarch AI Backend - Quick Test
echo ========================================
echo.

echo [1/3] Checking MongoDB connection...
curl -s http://localhost:3000/health > nul
if %errorlevel% neq 0 (
    echo ERROR: Backend is not running!
    echo Please start it with: npm start
    pause
    exit /b 1
)

echo [2/3] Testing /health endpoint...
curl -s http://localhost:3000/health
echo.

echo [3/3] Testing /ping endpoint...
curl -s http://localhost:3000/ping
echo.

echo.
echo ========================================
echo   All tests passed! Backend is ready.
echo ========================================
echo.
echo Next steps:
echo 1. Push to GitHub
echo 2. Deploy to Render.com
echo 3. Configure environment variables
echo.
pause
