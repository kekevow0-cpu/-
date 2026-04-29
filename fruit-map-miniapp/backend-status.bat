@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\backend-status.ps1"
pause