@echo off
cd /d "%~dp0"
start "" /b cmd /c "timeout /t 2 >nul & start http://localhost:5178"
node server.mjs
pause
