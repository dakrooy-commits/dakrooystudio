@echo off
setlocal
title Estudio do canal - servidor Expo
cd /d "%~dp0"
set "PATH=%PATH%;%ProgramFiles%\nodejs"
where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js nao encontrado. Instale em https://nodejs.org e abra de novo.
  pause
  exit /b 1
)
if not exist "node_modules\expo\package.json" (
  echo Baixando as bibliotecas. Isso acontece so na primeira vez e pode demorar.
  call npm ci
  if errorlevel 1 (
    echo.
    echo A instalacao falhou. Veja a mensagem acima.
    pause
    exit /b 1
  )
)
echo.
echo Celular e computador precisam estar no mesmo Wi-Fi.
echo Se o Windows perguntar sobre o firewall, permita em redes privadas.
echo.
call npx expo start --lan
pause
