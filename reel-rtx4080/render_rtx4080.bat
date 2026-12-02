@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0render_rtx4080.ps1" %*
pause
