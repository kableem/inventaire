// Adresse du PC sur le réseau actuel (le Wi-Fi change souvent), pour ouvrir l'application mobile sur le téléphone.
// Utilisé par la page web (bouton « Actualiser ») et par scripts/adresse-telephone.js.
const os = require('os');
const net = require('net');
const { execFile } = require('child_process');

const PORT_MOBILE = 8100;

// Toutes les adresses IPv4 utilisables (sans les cartes virtuelles)
function autresAdresses() {
  return Object.entries(os.networkInterfaces())
    .filter(([nom]) => !/vEthernet|VirtualBox|VMware|Loopback|WSL/i.test(nom))
    .flatMap(([nom, liste]) =>
      liste.filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map((a) => ({ nom, ip: a.address }))
    );
}

// Adresse de la carte qui a une passerelle (= la connexion utilisée en ce moment), sinon la première trouvée
function adressePrincipale() {
  return new Promise((ok) => {
    execFile(
      'powershell',
      ['-NoProfile', '-Command', "(Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1).IPv4Address.IPAddress"],
      { encoding: 'utf8', windowsHide: true, timeout: 8000 },
      (err, sortie) => {
        const ip = String(sortie ?? '').trim();
        ok(!err && /^\d+\.\d+\.\d+\.\d+$/.test(ip) ? ip : (autresAdresses()[0]?.ip ?? null));
      }
    );
  });
}

// true si un serveur répond sur ce port du PC, en IPv4 ou en IPv6 (l'application mobile est-elle lancée ?)
function tester(host, port) {
  return new Promise((ok) => {
    const s = net.connect({ host, port });
    const fin = (r) => { s.destroy(); ok(r); };
    s.setTimeout(800, () => fin(false));
    s.once('connect', () => fin(true));
    s.once('error', () => fin(false));
  });
}
const portOuvert = async (port) => (await Promise.all([tester('127.0.0.1', port), tester('::1', port)])).some(Boolean);

module.exports = { PORT_MOBILE, adressePrincipale, autresAdresses, portOuvert };
