@echo off
title Serveur Inventaire Kablem
rem A lancer SUR LE SERVEUR (pas sur un PC de developpement).
rem Une seule fenetre, un seul port (PORT dans backend\.env, 3100 conseille) :
rem   https://SERVEUR:PORT/          page web
rem   https://SERVEUR:PORT/mobile/   telephones
rem Ne touche pas a Magasin Kablem : autre port, autre base (inventaire_kablem).
rem Refuse de demarrer si le port est deja pris (par exemple par Magasin).

set RACINE=%~dp0
cd /d "%RACINE%"

echo.
echo  ==========================================
echo     INVENTAIRE KABLEM - serveur
echo  ==========================================
echo.

rem 1. Node.js installe ?
where node >nul 2>nul
if errorlevel 1 (
  echo  [ERREUR] Node.js n'est pas installe sur ce serveur.
  goto fin_erreur
)

rem 2. Configuration backend\.env : creee toute seule a partir de celle de Magasin (lue, jamais modifiee)
if exist "%RACINE%backend\.env" goto config_ok
echo  Premiere utilisation : configuration a partir de Magasin Kablem...
node "%RACINE%backend\scripts\config-serveur.js"
if not errorlevel 1 goto config_ok
echo.
set /p MAGASIN= Tapez le dossier de Magasin Kablem (ex. C:\magasin-kablem) puis Entree :
node "%RACINE%backend\scripts\config-serveur.js" "%MAGASIN%"
if errorlevel 1 (
  echo  [ERREUR] Pas de fichier backend\.env dans ce dossier.
  goto fin_erreur
)
:config_ok

rem 3. Modules (seulement la premiere fois)
set INSTALLER=0
if not exist "%RACINE%node_modules" set INSTALLER=1
if not exist "%RACINE%backend\node_modules" set INSTALLER=1
if not exist "%RACINE%frontend\node_modules" set INSTALLER=1
if not exist "%RACINE%mobile\node_modules" set INSTALLER=1
if "%INSTALLER%"=="1" (
  echo  Installation des modules ^(premiere fois, quelques minutes^)...
  call npm run install:all
  if errorlevel 1 (
    echo  [ERREUR] Installation impossible : verifiez la connexion internet.
    goto fin_erreur
  )
)

rem 4. Port choisi dans backend\.env, et verification qu'il est libre
for /f %%p in ('node "%RACINE%backend\scripts\port-config.js"') do set PORT=%%p
node "%RACINE%backend\scripts\port-ouvert.js" %PORT%
if not errorlevel 1 (
  echo  [ARRET] Le port %PORT% est deja utilise : soit Inventaire tourne deja,
  echo  soit c'est une autre application ^(Magasin ?^). Rien n'a ete lance.
  echo  Pour changer : ligne PORT= dans backend\.env ^(ex. 3100^).
  goto fin_erreur
)

rem 5. Base inventaire_kablem : mise a jour, ou creation si elle n'existe pas (rien n'est efface)
echo  Verification de la base de donnees...
call npm run migrer --silent >nul 2>nul
if errorlevel 1 (
  call npm run base --silent
  if errorlevel 1 (
    echo  [ERREUR] Base de donnees inaccessible : verifiez MySQL et DB_PASSWORD dans backend\.env
    goto fin_erreur
  )
)
echo  Base de donnees prete.

rem 6. Compilation du web et du mobile (a chaque lancement : prend la derniere version du code)
echo  Compilation du web et du mobile ^(1 a 3 minutes^)...
call npm run build >nul 2>nul
if errorlevel 1 (
  echo  [ERREUR] Compilation impossible. Detail : npm run build
  goto fin_erreur
)

rem 7. Demarrage (cette fenetre doit rester ouverte)
echo.
echo  ==========================================
echo   Inventaire Kablem demarre sur le port %PORT%
echo     Web    : https://ADRESSE-DU-SERVEUR:%PORT%/
echo     Mobile : https://ADRESSE-DU-SERVEUR:%PORT%/mobile/
echo   Ne fermez pas cette fenetre.
echo  ==========================================
echo.
cd /d "%RACINE%backend"
call npm start
goto fin_erreur

:fin_erreur
echo.
pause
exit /b 1
