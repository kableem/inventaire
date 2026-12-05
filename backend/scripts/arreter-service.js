// Arrête le serveur lancé par la tâche planifiée (processus notés dans backend/logs/service.pid).
// N'arrête que ces processus-là : jamais Magasin ni un autre programme Node.
const fs = require('fs');
const path = require('path');

const PID = path.join(__dirname, '..', 'logs', 'service.pid');
if (!fs.existsSync(PID)) process.exit(0);

const { service, serveur } = JSON.parse(fs.readFileSync(PID, 'utf8'));
for (const pid of [service, serveur]) {
  try {
    process.kill(pid);
  } catch {
    // déjà arrêté
  }
}
fs.unlinkSync(PID);
console.log('  Ancien serveur Inventaire arrêté.');
