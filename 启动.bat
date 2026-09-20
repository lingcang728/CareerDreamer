@echo off
rem CareerDreamer dev launcher.
cd /d "%~dp0"

where npm >nul 2>&1
if errorlevel 1 (
  echo [CareerDreamer] Node.js / npm not found on PATH.
  echo Please install Node.js 20.19+ first: https://nodejs.org/
  pause
  exit /b 1
)

rem Let Vite open the browser itself once the server is actually listening -
rem avoids the race where the tab opened before the dev server was up,
rem and always opens the right port if 5173 is taken.
npm run dev -- --open

rem Keep the window open so a startup failure stays visible.
pause
