@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title Aenara (Wid) — Lancador Desktop
cd /d "%~dp0"

echo ============================================================
echo   AENARA (WID) — Iniciando Aplicativo Desktop (Windows)
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERRO] Node.js nao encontrado neste computador.
  echo Instale a versao LTS em https://nodejs.org/ e execute este arquivo novamente.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/3] Primeira execucao detectada: instalando dependencias ^(npm install^)...
  call npm install
  if errorlevel 1 (
    echo [ERRO] Falha ao instalar dependencias com npm install.
    pause
    exit /b 1
  )
) else (
  echo [1/3] Dependencias locais verificadas ^(node_modules pronto^).
)

echo [2/3] Iniciando servidor local em http://localhost:3000 ...
start "Aenara (Wid) — Servidor Local" /min cmd /c "npm run dev"

echo Aguardando servidor ficar pronto...
set "READY=0"
for /L %%i in (1,1,20) do (
  powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3000' -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
  if not errorlevel 1 (
    set "READY=1"
    goto :LAUNCH_APP
  )
  timeout /t 1 /nobreak >nul
)

:LAUNCH_APP
echo [3/3] Abrindo Aenara (Wid) em janela dedicada de aplicativo (1536x864)...

set "EDGE_EXE="
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "EDGE_EXE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

set "CHROME_EXE="
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if exist "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" set "CHROME_EXE=%LocalAppData%\Google\Chrome\Application\chrome.exe"

if defined EDGE_EXE (
  start "" "%EDGE_EXE%" --app=http://localhost:3000 --window-size=1536,864
  goto :DONE
)

if defined CHROME_EXE (
  start "" "%CHROME_EXE%" --app=http://localhost:3000 --window-size=1536,864
  goto :DONE
)

start "" "http://localhost:3000"

:DONE
echo.
echo Aenara (Wid) iniciado! Para encerrar completamente o servidor depois de jogar,
echo feche a janela minimizada "Aenara (Wid) - Servidor Local" na barra de tarefas.
timeout /t 3 /nobreak >nul
endlocal
exit /b 0
