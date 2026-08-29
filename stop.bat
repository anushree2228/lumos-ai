@echo off
title Stop Investigation Agent Services
echo =====================================================================
echo        Stopping Missing Person Investigation Agent Services
echo =====================================================================
echo.

echo [1/2] Terminating processes on Port 8000 (Backend FastAPI)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":8000" ^| findstr "LISTENING"') do (
    echo Stopping PID %%a...
    taskkill /F /PID %%a >nul 2>&1
)

echo [2/2] Terminating processes on Port 3000 (Frontend Next.js)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000" ^| findstr "LISTENING"') do (
    echo Stopping PID %%a...
    taskkill /F /PID %%a >nul 2>&1
)

echo.
echo [OK] All frontend and backend services stopped successfully.
ping 127.0.0.1 -n 3 >nul 2>&1
