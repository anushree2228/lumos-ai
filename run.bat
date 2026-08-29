@echo off
setlocal enabledelayedexpansion
title Missing Person Investigation Agent - Launcher

:: Set root directory
set "ROOT_DIR=%~dp0"
cd /d "%ROOT_DIR%"

echo =====================================================================
echo           Missing Person Investigation Agent - Runner
echo =====================================================================
echo.

:: 1. Check Python
where python >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python was not found in your PATH!
    echo Please install Python 3.10 or newer from https://www.python.org/
    pause
    exit /b 1
)
echo [OK] Python detected.

:: 2. Check Node / NPM
where npm >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js and NPM were not found in your PATH!
    echo Please install Node.js v18 or newer from https://nodejs.org/
    pause
    exit /b 1
)
echo [OK] Node.js / NPM detected.

:: 3. Detect Python virtual environment if available
set "VENV_ACTIVATE="
if exist "%ROOT_DIR%.venv\Scripts\activate.bat" (
    set "VENV_ACTIVATE=%ROOT_DIR%.venv\Scripts\activate.bat"
    echo [OK] Using virtual environment in .venv
)
if not defined VENV_ACTIVATE if exist "%ROOT_DIR%venv\Scripts\activate.bat" (
    set "VENV_ACTIVATE=%ROOT_DIR%venv\Scripts\activate.bat"
    echo [OK] Using virtual environment in venv
)
if not defined VENV_ACTIVATE if exist "%ROOT_DIR%backend\.venv\Scripts\activate.bat" (
    set "VENV_ACTIVATE=%ROOT_DIR%backend\.venv\Scripts\activate.bat"
    echo [OK] Using virtual environment in backend\.venv
)
if not defined VENV_ACTIVATE if exist "%ROOT_DIR%backend\venv\Scripts\activate.bat" (
    set "VENV_ACTIVATE=%ROOT_DIR%backend\venv\Scripts\activate.bat"
    echo [OK] Using virtual environment in backend\venv
)

:: 4. Check Frontend dependencies
if not exist "%ROOT_DIR%frontend\node_modules\" (
    echo [INFO] Installing frontend dependencies...
    pushd "%ROOT_DIR%frontend"
    call npm install
    popd
)

echo.
echo ---------------------------------------------------------------------
echo  Starting Backend (FastAPI on http://127.0.0.1:8000)...
echo ---------------------------------------------------------------------

if defined VENV_ACTIVATE (
    start "Investigation Agent - Backend" cmd /k "title Investigation Agent - Backend && cd /d "%ROOT_DIR%" && call "%VENV_ACTIVATE%" && python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload"
) else (
    start "Investigation Agent - Backend" cmd /k "title Investigation Agent - Backend && cd /d "%ROOT_DIR%" && python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload"
)

echo.
echo ---------------------------------------------------------------------
echo  Starting Frontend (Next.js on http://localhost:3000)...
echo ---------------------------------------------------------------------
start "Investigation Agent - Frontend" cmd /k "title Investigation Agent - Frontend && cd /d "%ROOT_DIR%frontend" && npm run dev"

echo.
echo =====================================================================
echo  Services started in dedicated terminal windows!
echo.
echo  - Frontend Dashboard: http://localhost:3000
echo  - Backend API:        http://localhost:8000
echo  - API Swagger Docs:   http://localhost:8000/docs
echo  - WebSocket Stream:   ws://localhost:8000/ws/events
echo =====================================================================
echo.

:: Wait briefly and open browser
ping 127.0.0.1 -n 4 >nul 2>&1
start http://localhost:3000

:MENU
echo.
echo Choose an action:
echo  [1] Open Frontend in browser (http://localhost:3000)
echo  [2] Open API Documentation in browser (http://localhost:8000/docs)
echo  [3] Stop all running servers and exit
echo  [4] Exit launcher (leave servers running in their own windows)
echo.
set /p "CHOICE=Enter choice [1-4]: "

if "%CHOICE%"=="1" (
    start http://localhost:3000
    goto MENU
)
if "%CHOICE%"=="2" (
    start http://localhost:8000/docs
    goto MENU
)
if "%CHOICE%"=="3" (
    echo Stopping servers...
    call "%ROOT_DIR%stop.bat"
    exit /b 0
)
if "%CHOICE%"=="4" (
    exit /b 0
)

echo Invalid selection. Please enter 1, 2, 3, or 4.
goto MENU
