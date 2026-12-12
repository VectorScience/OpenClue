@echo off
setlocal
cd /d "%~dp0"
set "OPENCLUE_API_URL=http://127.0.0.1:8080/v1"
if not defined OPENCLUE_MODEL set "OPENCLUE_MODEL=gpt-6.2-astra"
if not defined OPENCLUE_KEY_SOURCE if exist "%~dp0proxy.local.txt" set /p "OPENCLUE_KEY_SOURCE="<"%~dp0proxy.local.txt"
if not defined OPENCLUE_KEY_SOURCE if exist "%~dp0.env" set "OPENCLUE_KEY_SOURCE=%~dp0.env"
if not exist "src-tauri\target\debug\openclue.exe" (
  echo Build OpenClue first. See README.md.
  pause
  exit /b 1
)
start "" "%~dp0src-tauri\target\debug\openclue.exe"
