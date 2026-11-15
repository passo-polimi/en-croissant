@echo off
setlocal
title En Croissant (Moddato)
cd /d "%~dp0"

echo ===================================================
echo   Avvio di En Croissant (Moddato - Coach Mode)
echo ===================================================
echo.

:: Controllo e liberazione porta 1420 se occupata da una sessione precedente
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":1420" ^| findstr "LISTENING"') do (
    echo Trovata istanza precedente sulla porta 1420 (PID %%a). Chiusura in corso...
    taskkill /F /PID %%a >nul 2>&1
)

:: Avvio del gioco
echo Avvio in corso...
call pnpm dev

if %ERRORLEVEL% neq 0 (
    echo.
    echo Si e' verificato un problema durante l'avvio.
    pause
)
