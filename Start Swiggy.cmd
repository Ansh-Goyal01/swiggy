@echo off
setlocal
cd /d "%~dp0"
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)" >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 LTS from https://nodejs.org/ and reopen this file.
  pause
  exit /b 1
)
echo Swiggy Batch - private local session
echo 1  Live quotes only, payments off
echo 2  Enable one real solo checkout with final review
choice /C 12 /N /M "Choose 1 or 2 "
if errorlevel 3 exit /b 1
if not errorlevel 1 exit /b 1
set "MODE="
if errorlevel 2 set "MODE=--checkout"
call npx --yes pnpm@11.25.0 install --frozen-lockfile
if errorlevel 1 (
  echo Could not install dependencies. Check your connection and Node.js version.
  pause
  exit /b 1
)
node scripts/start-live.mjs %MODE%
pause
