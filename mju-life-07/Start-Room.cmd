@echo off
chcp 65001 >nul
cd /d "%~dp0"
title MJU Life - LAN
"runtime\node.exe" "room.cjs" --lan --open
if errorlevel 1 pause
