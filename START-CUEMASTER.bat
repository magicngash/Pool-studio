@echo off
setlocal enabledelayedexpansion
title CueMaster Lite - Local Tournament Server
cd /d "%~dp0"

echo ============================================================
echo   CueMaster Lite - Pool Tournament Control Server
echo ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo.
    echo Please install Node.js 20 LTS or newer from https://nodejs.org/
    echo After installing Node.js, double-click START-CUEMASTER.bat again.
    echo.
    pause
    exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo [OK] Found Node.js %NODE_VER%

if not exist "node_modules" (
    echo.
    echo [SETUP] Installing dependencies for first-time run...
    call npm install
    if errorlevel 1 (
        echo [ERROR] Failed to install dependencies. Check internet connection for initial setup.
        pause
        exit /b 1
    )
)

if not exist "dist\index.html" (
    echo.
    echo [BUILD] Building CueMaster Lite production bundle...
    call npm run build
    if errorlevel 1 (
        echo [ERROR] Build failed.
        pause
        exit /b 1
    )
)

echo.
echo [INFO] Local Operator Dashboard : http://localhost:3000
echo [INFO] HDMI Spectator Display   : http://localhost:3000/tv
echo.
echo [INFO] Detecting Wi-Fi / LAN IPv4 addresses for Smart TV browser:
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address"') do (
    set "IP=%%a"
    set "IP=!IP: =!"
    echo        Smart TV URL: http://!IP!:3000/tv
)

echo.
echo [IMPORTANT] Keep this window OPEN for the entire tournament.
echo             If Windows Firewall prompts, allow access on Private networks.
echo.

start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3000"

set NODE_ENV=production
call npm start

echo.
echo [STOPPED] CueMaster Lite server exited.
pause
