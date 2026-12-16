@echo off
setlocal
if /I "%~d0"=="C:" (
  echo Extract the whole folder to D: or another drive outside C: first.
  pause
  exit /b 1
)
cd /d "%~dp0"
if not exist "runtime\python.exe" (
  echo Place the Windows embeddable Python package in runtime as described in README.md.
  pause
  exit /b 1
)
if not exist "data\temp" mkdir "data\temp"
set "TEMP=%CD%\data\temp"
set "TMP=%TEMP%"
"runtime\python.exe" -B server.py --open
if errorlevel 1 pause
