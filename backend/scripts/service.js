// Lancé par la tâche planifiée « Inventaire Kablem » au démarrage du serveur (sans fenêtre) :
// démarre l'API (qui sert aussi le web et le mobile) et la relance 10 s après si elle s'arrête.
// Journal : backend/logs/serveur.log. Numéros des processus : backend/logs/service.pid (pour arreter-service.js).
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const BACKEND = path.join(__dirname, '..');
const LOGS = path.join(BACKEND, 'logs');
const PID = path.join(LOGS, 'service.pid');
fs.mkdirSync(LOGS, { recursive: true });

const journal = fs.createWriteStream(path.join(LOGS, 'serveur.log'), { flags: 'a' });
const noter = (texte) => journal.write(`[${new Date().toLocaleString('fr-FR')}] ${texte}\n`);

function demarrer() {
  const serveur = spawn(process.execPath, [path.join(BACKEND, 'src', 'server.js')], { cwd: BACKEND, windowsHide: true });
  fs.writeFileSync(PID, JSON.stringify({ service: process.pid, serveur: serveur.pid }));
  noter('Démarrage du serveur Inventaire Kablem');
  serveur.stdout.pipe(journal, { end: false });
  serveur.stderr.pipe(journal, { end: false });
  serveur.on('exit', (code) => {
    noter(`Serveur arrêté (code ${code}) : relance dans 10 secondes`);
    setTimeout(demarrer, 10000);
  });
}

demarrer();
