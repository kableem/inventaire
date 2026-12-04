// Trouve l'adresse du PC sur le réseau actuel (le Wi-Fi change souvent) et ouvre dans le navigateur
// une page avec l'adresse de l'application mobile et son QR code, à scanner avec le téléphone.
//   node scripts/adresse-telephone.js        (lancé par demarrer-mobile.bat)
const os = require('os');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const QRCode = require('qrcode');
const { PORT_MOBILE: PORT, adressePrincipale, autresAdresses } = require('../src/adresse');

(async () => {
  const ip = await adressePrincipale();
  if (!ip) {
    console.log('Aucune connexion réseau trouvée : connectez le PC au Wi-Fi puis relancez.');
    process.exitCode = 1;
    return;
  }
  const url = `https://${ip}:${PORT}`;
  const qr = await QRCode.toString(url, { type: 'svg', margin: 1, width: 260 });
  const autres = autresAdresses().filter((a) => a.ip !== ip);

  const page = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Inventaire Kablem · téléphone</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; font-family: Segoe UI, Arial, sans-serif; background: #eef1f5; color: #0b1f44; }
  .carte { max-width: 460px; padding: 32px; text-align: center; background: #fff; border-radius: 18px; box-shadow: 0 8px 30px rgba(11, 31, 68, .12); }
  h1 { margin: 0 0 6px; font-size: 22px; }
  .adresse { margin: 18px 0; padding: 12px; font: 700 24px Consolas, monospace; color: #0c71c3; background: #f4f7fb; border-radius: 10px; user-select: all; }
  ol { text-align: left; line-height: 1.6; }
  small { color: #667; }
</style></head>
<body><div class="carte">
  <h1>Application mobile · Inventaire Kablem</h1>
  <small>Adresse pour le Wi-Fi actuel (${new Date().toLocaleString('fr-FR')})</small>
  <div>${qr}</div>
  <div class="adresse">${url}</div>
  <ol>
    <li>Le téléphone doit être sur le <b>même Wi-Fi</b> que ce PC.</li>
    <li>Scannez le QR code avec l'appareil photo, ou tapez l'adresse.</li>
    <li>Avertissement de sécurité : « Paramètres avancés », puis « Continuer ».</li>
  </ol>
  <small>Wi-Fi changé ? Relancez demarrer-mobile.bat : l'adresse sera mise à jour.</small>
  ${autres.length ? `<p><small>Autres adresses du PC : ${autres.map((a) => `${a.ip} (${a.nom})`).join(', ')}</small></p>` : ''}
</div></body></html>`;

  const fichier = path.join(os.tmpdir(), 'inventaire-kablem-telephone.html');
  fs.writeFileSync(fichier, page);
  execSync(`start "" "${fichier}"`, { shell: 'cmd.exe' });
  console.log(`Adresse du téléphone : ${url}`);
})();
