@echo off
chcp 65001 >nul
title Inventaire Kablem - demarrage mobile
rem Demarre l'API (port 3000) et l'application mobile (https, port 8100) si elles ne tournent pas deja,
rem puis ouvre dans le navigateur une page avec l'adresse du telephone et son QR code.
rem L'adresse est recalculee a chaque lancement : apres un changement de Wi-Fi, il suffit de relancer.

set RACINE=%~dp0

rem API : seulement si elle ne repond pas deja
call :port_ouvert 3000
if errorlevel 1 (
  start "API Inventaire Kablem" /min cmd /k "cd /d "%RACINE%backend" && npm run dev"
) else (
  echo API deja demarree sur le port 3000.
)

rem Application mobile : seulement si elle ne repond pas deja
call :port_ouvert 8100
if errorlevel 1 (
  start "Mobile Inventaire Kablem" /min cmd /k "cd /d "%RACINE%mobile" && npm start"
) else (
  echo Application mobile deja demarree sur le port 8100.
)

echo.
echo Attente du demarrage (jusqu'a 3 minutes la premiere fois)...
node "%RACINE%backend\scripts\port-ouvert.js" 8100 180

echo.
cd /d "%RACINE%backend"
node scripts\adresse-telephone.js
echo.
echo  Ne fermez pas les fenetres « API » et « Mobile » : elles font tourner l'application.
echo  Wi-Fi change ? Relancez ce raccourci : l'adresse sera mise a jour.
echo.
"%SystemRoot%\System32\timeout.exe" /t 15
exit /b

rem Renvoie 0 si un serveur repond sur le port donne (127.0.0.1), 1 sinon
:port_ouvert
node "%RACINE%backend\scripts\port-ouvert.js" %1
exit /b %errorlevel%
