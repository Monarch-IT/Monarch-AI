@echo off
call "D:\ProgrammingC++\2022\Community\VC\Auxiliary\Build\vcvars64.bat"

:: Use Clang-CL
set "CLANG_BIN=D:\ProgrammingC++\Shared\Android\AndroidNDK\android-ndk-r23c\toolchains\llvm\prebuilt\windows-x86_64\bin\clang-cl.exe"
set "CC=%CLANG_BIN%"
set "CXX=%CLANG_BIN%"
set "CFLAGS=/D_ALLOW_COMPILER_AND_STL_VERSION_MISMATCH"
set "CXXFLAGS=/D_ALLOW_COMPILER_AND_STL_VERSION_MISMATCH"

cd /d "d:\Projects\Monarch-AI\app\src-tauri"
cargo check --verbose > check_log.txt 2>&1
type check_log.txt
