@echo off
setlocal enabledelayedexpansion
for %%I in ("%~dp0..") do set "ROOT=%%~fI"
set "DRV=!ROOT:~0,1!"
for %%C in (A B C D E F G H I J K L M N O P Q R S T U V W X Y Z) do if /i "!DRV!"=="%%C" set "DRV=%%C"
set "ROOT=!DRV!!ROOT:~1!"
cd /d "!ROOT!"

echo [1/3] Running Vitest...
call npx vitest run
if errorlevel 1 exit /b %errorlevel%

echo [2/3] Running TypeScript check...
call npx tsc --noEmit
if errorlevel 1 exit /b %errorlevel%

echo [3/3] Running Vite build...
call npm run build
if errorlevel 1 exit /b %errorlevel%

echo All checks passed.
