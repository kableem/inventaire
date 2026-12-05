@echo off
title Installer le service Inventaire Kablem
rem A lancer SUR LE SERVEUR, en administrateur (clic droit > Executer en tant qu'administrateur).
rem Inventaire Kablem tourne ensuite tout le temps : il demarre avec le serveur, sans fenetre,
rem et se relance tout seul s'il s'arrete. Ne touche pas a Magasin Kablem.
rem A relancer apres chaque mise a jour du code (git pull) : recompile et redemarre Inventaire.

set RACINE=%~dp0
set TACHE=Inventaire Kablem
cd /d "%RACINE%"

echo.
echo  ==========================================
echo     INVENTAIRE KABLEM - service automatique
echo  ==========================================
echo.

rem 1. Administrateur ?
net session >nul 2>nul
if errorlevel 1 (
  echo  [ERREUR] Faites un clic droit sur ce fichier, puis
  echo  "Executer en tant qu'administrateur".
  goto fin
)

rem 2. Premiere configuration faite ?
if not exist "%RACINE%backend\.env" goto pas_pret
if not exist "%RACINE%backend\node_modules" goto pas_pret
if not exist "%RACINE%frontend\node_modules" goto pas_pret
if not exist "%RACINE%mobile\node_modules" goto pas_pret

rem 3. Arret de l'ancienne version d'Inventaire (uniquement Inventaire)
schtasks /Query /TN "%TACHE%" >nul 2>nul
if not errorlevel 1 schtasks /End /TN "%TACHE%" >nul 2>nul
node "%RACINE%backend\scripts\arreter-service.js"

rem 4. Le port d'Inventaire doit etre libre
for /f %%p in ('node "%RACINE%backend\scripts\port-config.js"') do set PORT=%%p
node "%RACINE%backend\scripts\port-ouvert.js" %PORT%
if not errorlevel 1 (
  echo  [ARRET] Le port %PORT% est encore utilise.
  echo  Fermez la fenetre noire "npm start" d'Inventaire, puis relancez ce fichier.
  echo  ^(Si aucune fenetre d'Inventaire n'est ouverte : une autre application utilise ce port.^)
  goto fin
)

rem 5. Base de donnees inventaire_kablem (rien n'est efface)
echo  Verification de la base de donnees...
call npm run migrer --silent >nul 2>nul
if errorlevel 1 (
  call npm run base --silent
  if errorlevel 1 (
    echo  [ERREUR] Base de donnees inaccessible : verifiez MySQL et backend\.env
    goto fin
  )
)

rem 6. Compilation du web et du mobile (derniere version du code)
echo  Compilation du web et du mobile ^(1 a 3 minutes^)...
call npm run build >nul 2>nul
if errorlevel 1 (
  echo  [ERREUR] Compilation impossible. Detail : npm run build
  goto fin
)

rem 7. Tache planifiee : demarrage avec le serveur, sans limite de duree
echo  Creation de la tache planifiee "%TACHE%"...
node "%RACINE%backend\scripts\installer-tache.js"
if errorlevel 1 (
  echo  [ERREUR] Tache planifiee impossible a creer.
  goto fin
)

rem 8. Demarrage maintenant
schtasks /Run /TN "%TACHE%" >nul
echo  Demarrage...
node "%RACINE%backend\scripts\port-ouvert.js" %PORT% 120
if errorlevel 1 (
  echo  [ERREUR] Inventaire ne repond pas. Journal : backend\logs\serveur.log
  goto fin
)

echo.
echo  ==========================================
echo   C'est fait : Inventaire Kablem tourne en permanence
echo   sur le port %PORT%, meme apres un redemarrage du serveur.
echo   Aucune fenetre a laisser ouverte.
echo   Journal : backend\logs\serveur.log
echo  ==========================================
goto fin

:pas_pret
echo  [A FAIRE] Lancez d'abord une fois "Serveur Inventaire Kablem.bat",
echo  fermez sa fenetre quand il a demarre, puis relancez ce fichier.

:fin
echo.
pause
