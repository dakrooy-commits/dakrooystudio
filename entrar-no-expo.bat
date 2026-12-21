@echo off
setlocal
title Entrar no Expo
cd /d "%~dp0"
set "PATH=%PATH%;%ProgramFiles%\nodejs"
echo O login abre no seu navegador. Entre na sua conta do Expo por la.
echo Sem conta? Crie em https://expo.dev/signup
echo.
call npx expo login
if errorlevel 1 (
  echo.
  echo O login nao foi concluido. Feche e abra este arquivo para tentar de novo.
  pause
  exit /b 1
)
call "%~dp0abrir-no-celular.bat"
