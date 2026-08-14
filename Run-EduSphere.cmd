@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\run-edusphere.ps1"
if errorlevel 1 (
  echo.
  echo EduSphere could not be started. Review the message above.
  pause
)
endlocal
