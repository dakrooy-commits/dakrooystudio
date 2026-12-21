@echo off
setlocal
title Publicar versao
cd /d "%~dp0"
set "PATH=%PATH%;%ProgramFiles%\nodejs;%ProgramFiles%\GitHub CLI"
for /f "usebackq delims=" %%v in (`node -p "require('./package.json').version"`) do set VERSAO=%%v
echo Versao em package.json: %VERSAO%
echo Escreva o que mudou em NOVIDADES.md antes de continuar.
pause
if exist "release\Estudio-do-canal-%VERSAO%.exe" goto subir
call npm run windows:portatil
if errorlevel 1 goto erro
:subir
gh auth status >nul 2>nul || gh auth login --web --git-protocol https --hostname github.com
if errorlevel 1 goto erro
gh release create v%VERSAO% "release\Estudio-do-canal-%VERSAO%.exe" -R dakrooy-commits/dakrooystudio --title "Versao %VERSAO%" --notes-file NOVIDADES.md
if errorlevel 1 goto erro
echo.
echo Publicada. Os programas abertos vao avisar em ate 6 horas.
pause
exit /b 0
:erro
echo.
echo Algo deu errado. Veja a mensagem acima.
pause
exit /b 1
