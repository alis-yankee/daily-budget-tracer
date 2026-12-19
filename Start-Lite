@echo off
setlocal
if /I "%~d0"=="C:" (
  echo Extract the whole folder to D: or another drive outside C: first.
  pause
  exit /b 1
)
cd /d "%~dp0"
if not exist "runtime\python.exe" (
  echo Missing runtime\python.exe. Extract the whole ZIP into a new folder.
  echo Download it from https://github.com/alis-yankee/daily-budget-tracer/archive/refs/heads/main.zip
  pause
  exit /b 1
)
if not exist "data\temp" mkdir "data\temp"
set "TEMP=%CD%\data\temp"
set "TMP=%TEMP%"
echo Keep this window open. Once the server starts, open the address below in your browser.
"runtime\python.exe" -B server.py
if errorlevel 1 pause
