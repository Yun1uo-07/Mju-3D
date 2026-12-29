@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0" || exit /b 1
title MJU Life World 0.22 - LAN
if exist "runtime\node.exe" (
  "runtime\node.exe" "room.cjs" --lan --open
) else (
  node "room.cjs" --lan --open
)
if errorlevel 1 pause
