@echo off
echo Initializing MSVC Environment...
call "D:\ProgrammingC++\2022\Community\VC\Auxiliary\Build\vcvars64.bat"

:: Sanitize paths (remove double backslashes which might confuse cc-rs)
set "INCLUDE=D:\ProgrammingC++\2022\Community\VC\Tools\MSVC\14.44.35207\include;D:\ProgrammingC++\2022\Community\VC\Tools\MSVC\14.44.35207\ATLMFC\include;D:\ProgrammingC++\2022\Community\VC\Auxiliary\VS\include;C:\Program Files (x86)\Windows Kits\10\include\10.0.26100.0\ucrt;C:\Program Files (x86)\Windows Kits\10\include\10.0.26100.0\um;C:\Program Files (x86)\Windows Kits\10\include\10.0.26100.0\shared;C:\Program Files (x86)\Windows Kits\10\include\10.0.26100.0\winrt;C:\Program Files (x86)\Windows Kits\10\include\10.0.26100.0\cppwinrt;C:\Program Files (x86)\Windows Kits\NETFXSDK\4.8\include\um"
set "LIB=D:\ProgrammingC++\2022\Community\VC\Tools\MSVC\14.44.35207\ATLMFC\lib\x64;D:\ProgrammingC++\2022\Community\VC\Tools\MSVC\14.44.35207\lib\x64;C:\Program Files (x86)\Windows Kits\NETFXSDK\4.8\lib\um\x64;C:\Program Files (x86)\Windows Kits\10\lib\10.0.26100.0\ucrt\x64;C:\Program Files (x86)\Windows Kits\10\lib\10.0.26100.0\um\x64"

:: Use Clang-CL from Android NDK to bypass broken MSVC cl.exe
set "CLANG_BIN=D:\ProgrammingC++\Shared\Android\AndroidNDK\android-ndk-r23c\toolchains\llvm\prebuilt\windows-x86_64\bin\clang-cl.exe"
set "CC=%CLANG_BIN%"
set "CXX=%CLANG_BIN%"

:: Force bypass of STL version check
set "CFLAGS=/D_ALLOW_COMPILER_AND_STL_VERSION_MISMATCH"
set "CXXFLAGS=/D_ALLOW_COMPILER_AND_STL_VERSION_MISMATCH"

echo Using Compiler: %CC%
echo With CFLAGS: %CFLAGS%
echo Environment initialized. Launching Monarch AI...
cd /d "d:\Projects\Monarch-AI\app"
npm run tauri build
