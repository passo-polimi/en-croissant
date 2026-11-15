@echo off
setlocal
title En Croissant (Moddato)
cd /d "%~dp0"

echo ===================================================
echo   Avvio di En Croissant (Moddato - Coach Mode)
echo ===================================================
echo.

REM Avvio del gioco
echo Avvio in corso...
call pnpm dev

if %ERRORLEVEL% neq 0 (
    echo.
    echo Si e' verificato un problema durante l'avvio.
    pause
)
