@echo off

echo Starting Backend...
start "" cmd /k "cd /d %~dp0backend && npm start"

echo Starting Frontend...
start "" cmd /k "cd /d %~dp0 && npm run dev"

pause