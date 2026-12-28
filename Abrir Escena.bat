@echo off
title Escena
cd /d "%~dp0"
echo Encendiendo Escena. No cierres esta ventana mientras la muestras.
echo Para apagarla: Ctrl + C y luego S.
start "" cmd /c "timeout /t 25 >nul && start http://localhost:3000/artista-de-ejemplo"
pnpm dev
