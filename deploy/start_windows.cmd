@echo off
rem double-click to start houser. close the window to stop it.
title Houser
pushd "%~dp0.."
where node >nul 2>nul
if errorlevel 1 goto file
node deploy\server.cjs --open
if errorlevel 1 pause
exit /b

:file
rem without node the page still plays; only jam room codes need the server.
echo node is not installed, so houser opens as a file, without jam room codes.
start "" "%CD%\src\index.html"
