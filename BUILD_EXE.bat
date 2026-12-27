@echo off
setlocal
cd /d "%~dp0"
title RetroVault Windows Build

echo ========================================
echo RetroVault - Windows EXE build
echo ========================================
 echo.

where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js was not found.
  echo Install Node.js LTS from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo [1/2] Installing dependencies...
  call npm install
  if errorlevel 1 goto failed
) else (
  echo [1/2] Dependencies already installed.
)

echo.
echo [2/2] Building EXE...
call npm run build:win
if errorlevel 1 goto failed

echo.
echo SUCCESS. EXE files are in the release folder.
if exist "%~dp0release" start "" "%~dp0release"
pause
exit /b 0

:failed
echo.
echo BUILD FAILED. Please send the error text or a screenshot.
pause
exit /b 1
