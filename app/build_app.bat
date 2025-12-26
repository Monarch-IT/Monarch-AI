@echo off
echo Initializing MSVC Environment for Monarch AI...
set VSCMD_DEBUG=0
call "D:\ProgrammingC++\2022\Community\VC\Auxiliary\Build\vcvars64.bat"

if %ERRORLEVEL% neq 0 (
    echo [ERROR] Failed to initialize MSVC environment.
    exit /b 1
)

echo Environment initialized. Building Monarch AI...
npm run tauri build -- --debug
