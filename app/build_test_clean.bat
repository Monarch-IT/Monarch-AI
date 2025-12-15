@echo off
call "D:\ProgrammingC++\2022\Community\VC\Auxiliary\Build\vcvars64.bat"
echo PATH is %PATH%
echo INCLUDE is %INCLUDE%
echo Running clean compilation test...
cl test_no_sdk.cpp > compile_log_clean.txt 2>&1
type compile_log_clean.txt
