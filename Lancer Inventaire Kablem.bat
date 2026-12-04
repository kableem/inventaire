@echo off
chcp 65001 >nul
title Inventaire Kablem - lancement
rem Double-clic : lance toute l'application (API, web, mobile) puis ouvre la page web.
rem  - installe les modules la premiere fois ;
rem  - cree ou met a jour la base (n'efface jamais rien) ;
rem  - ne relance pas une partie qui tourne deja.

set RACINE=%~dp0
cd /d "%RACINE%"

echo.
echo  ==========================================
echo     INVENTAIRE KABLEM - demarrage
echo  ==========================================
echo.

rem 1. Node.js installe ?
where node >nul 2>nul
if errorlevel 1 (
  echo  [ERREUR] Node.js n'est pas installe sur ce PC.
  echo  Installez Node.js 20 depuis https://nodejs.org puis relancez.
  goto fin_erreur
)

rem 2. Fichier de configuration backend\.env
if not exist "%RACINE%backend\.env" (
  copy "%RACINE%backend\.env.example" "%RACINE%backend\.env" >nul
  echo  [A FAIRE] Premiere utilisation : ecrivez le mot de passe MySQL
  echo  sur la ligne DB_PASSWORD du fichier qui va s'ouvrir, enregistrez,
  echo  fermez le Bloc-notes, puis relancez ce fichier.
  start /wait notepad "%RACINE%backend\.env"
  goto fin_erreur
)

rem 3. Modules (seulement la premiere fois)
set INSTALLER=0
if not exist "%RACINE%node_modules" set INSTALLER=1
if not exist "%RACINE%backend\node_modules" set INSTALLER=1
if not exist "%RACINE%frontend\node_modules" set INSTALLER=1
if not exist "%RACINE%mobile\node_modules" set INSTALLER=1
if "%INSTALLER%"=="1" (
  echo  Installation des modules (premiere fois, quelques minutes^)...
  call npm run install:all
  if errorlevel 1 (
    echo  [ERREUR] Installation impossible : verifiez la connexion internet.
    goto fin_erreur
  )
)

rem 4. Base de donnees : mise a jour, ou creation si elle n'existe pas (rien n'est efface)
echo  Verification de la base de donnees...
call npm run migrer --silent >nul 2>nul
if errorlevel 1 (
  call npm run base --silent
  if errorlevel 1 (
    echo.
    echo  [ERREUR] Base de donnees inaccessible.
    echo  Verifiez que MySQL est demarre et que DB_PASSWORD est correct dans backend\.env
    goto fin_erreur
  )
)
echo  Base de donnees prete.

rem 5. Lancement de chaque partie si elle ne tourne pas deja
call :lancer 3000 "API Inventaire Kablem" backend "npm run dev"
call :lancer 4200 "Web Inventaire Kablem" frontend "npm start"
call :lancer 8100 "Mobile Inventaire Kablem" mobile "npm start"

echo.
echo  Attente du demarrage (jusqu'a 3 minutes la premiere fois)...
node "%RACINE%backend\scripts\port-ouvert.js" 3000 180
node "%RACINE%backend\scripts\port-ouvert.js" 4200 180
if errorlevel 1 (
  echo  [ERREUR] Le web ne demarre pas : regardez la fenetre « Web Inventaire Kablem ».
  goto fin_erreur
)

rem 6. Ouverture de la page web
start "" http://localhost:4200
echo.
echo  ==========================================
echo   C'est pret : la page web est ouverte.
echo   Bouton « Telephone » en haut de la page
echo   pour ouvrir le scan sur le telephone.
echo.
echo   Ne fermez pas les fenetres API / Web / Mobile
echo   (dans la barre des taches) : elles font
echo   tourner l'application. Pour tout arreter,
echo   fermez-les.
echo  ==========================================
echo.
"%SystemRoot%\System32\timeout.exe" /t 20
exit /b 0

:fin_erreur
echo.
pause
exit /b 1

rem Lance une partie dans sa propre fenetre (reduite) si son port ne repond pas
rem   %1 = port   %2 = titre   %3 = dossier   %4 = commande
:lancer
node "%RACINE%backend\scripts\port-ouvert.js" %1
if errorlevel 1 (
  echo  Lancement : %~2
  start "%~2" /min cmd /k "cd /d "%RACINE%%~3" && %~4"
) else (
  echo  Deja lance : %~2
)
exit /b 0
