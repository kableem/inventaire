// Un serveur répond-il sur ce port du PC ? Code de sortie 0 = oui, 1 = non.
//   node scripts/port-ouvert.js 8100              test immédiat
//   node scripts/port-ouvert.js 8100 180          attend jusqu'à 180 secondes qu'il réponde
// Essaie 127.0.0.1 et ::1 : le serveur web d'Angular n'écoute parfois que sur ::1 (IPv6).
// Utilisé par « Lancer Inventaire Kablem.bat » et demarrer-mobile.bat (un test en PowerShell est bloqué par l'antivirus).
const net = require('net');

const port = Number(process.argv[2]);
const attente = Number(process.argv[3] || 0) * 1000;
const fin = Date.now() + attente;

function tester(host) {
  return new Promise((ok) => {
    const s = net.connect({ host, port });
    const fini = (r) => { s.destroy(); ok(r); };
    s.setTimeout(800);
    s.once('connect', () => fini(true));
    s.once('error', () => fini(false));
    s.once('timeout', () => fini(false));
  });
}

async function essayer() {
  const [v4, v6] = await Promise.all([tester('127.0.0.1'), tester('::1')]);
  if (v4 || v6) process.exit(0);
  if (Date.now() < fin) setTimeout(essayer, 2000);
  else process.exit(1);
}

essayer();
