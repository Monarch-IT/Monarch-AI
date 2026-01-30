@echo off
set "RUSTUP_HOME=D:\Custom\DevCache\.rustup"
set "CARGO_HOME=D:\Custom\DevCache\.cargo"

set "MSVC_ROOT=D:\Custom\MSVC\Tools\MSVC\14.44.35207"
set "WIN_SDK_ROOT=C:\Program Files (x86)\Windows Kits\10"
set "WIN_SDK_VER=10.0.26100.0"

echo Configuring manual MSVC environment...

set "PATH=%MSVC_ROOT%\bin\Hostx64\x64;%CARGO_HOME%\bin;D:\Custom\DevCache\.rustup\toolchains\stable-x86_64-pc-windows-msvc\bin;%PATH%"

set "INCLUDE=%MSVC_ROOT%\include;%WIN_SDK_ROOT%\Include\%WIN_SDK_VER%\ucrt;%WIN_SDK_ROOT%\Include\%WIN_SDK_VER%\um;%WIN_SDK_ROOT%\Include\%WIN_SDK_VER%\shared"

set "LIB=%MSVC_ROOT%\lib\x64;%WIN_SDK_ROOT%\Lib\%WIN_SDK_VER%\ucrt\x64;%WIN_SDK_ROOT%\Lib\%WIN_SDK_VER%\um\x64"

if "%1"=="" (
    echo No directory specified
    exit /b 1
)

cd /d "%~1"
echo Running tauri build in %cd%...
npm run tauri build
