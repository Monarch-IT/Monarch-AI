@echo off
call "D:\ProgrammingC++\2022\Community\VC\Auxiliary\Build\vcvars64.bat"

:: Sanitize paths (Same as launch_with_msvc.bat)
set "INCLUDE=D:\ProgrammingC++\2022\Community\VC\Tools\MSVC\14.44.35207\include;D:\ProgrammingC++\2022\Community\VC\Tools\MSVC\14.44.35207\ATLMFC\include;D:\ProgrammingC++\2022\Community\VC\Auxiliary\VS\include;C:\Program Files (x86)\Windows Kits\10\include\10.0.26100.0\ucrt;C:\Program Files (x86)\Windows Kits\10\include\10.0.26100.0\um;C:\Program Files (x86)\Windows Kits\10\include\10.0.26100.0\shared;C:\Program Files (x86)\Windows Kits\10\include\10.0.26100.0\winrt;C:\Program Files (x86)\Windows Kits\10\include\10.0.26100.0\cppwinrt;C:\Program Files (x86)\Windows Kits\NETFXSDK\4.8\include\um"
set "LIB=D:\ProgrammingC++\2022\Community\VC\Tools\MSVC\14.44.35207\ATLMFC\lib\x64;D:\ProgrammingC++\2022\Community\VC\Tools\MSVC\14.44.35207\lib\x64;C:\Program Files (x86)\Windows Kits\NETFXSDK\4.8\lib\um\x64;C:\Program Files (x86)\Windows Kits\10\lib\10.0.26100.0\ucrt\x64;C:\Program Files (x86)\Windows Kits\10\lib\10.0.26100.0\um\x64"

echo Running compiler on NO SDK...
cl test_no_sdk.cpp > compile_log_simple.txt 2>&1
type compile_log_simple.txt

echo Running compiler on SDK...
cl test.cpp > compile_log_sdk.txt 2>&1
type compile_log_sdk.txt
