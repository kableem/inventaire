// Crée backend/.env sur le serveur à partir du .env de Magasin Kablem (lu seulement, jamais modifié) :
// même MySQL (hôte, utilisateur, mot de passe) et même certificat HTTPS, mais autre port et autre base.
//   node backend/scripts/config-serveur.js                       cherche le dossier de Magasin tout seul
//   node backend/scripts/config-serveur.js "D:\magasin-kablem"   dossier de Magasin donné
// Code de sortie 0 = .env créé (ou déjà là), 1 = Magasin introuvable.
const fs = require('fs');
const path = require('path');
const os = require('os');

const RACINE = path.join(__dirname, '..', '..');
const CIBLE = path.join(RACINE, 'backend', '.env');
const PORT_INVENTAIRE = 3100;

function lireEnv(fichier) {
  const valeurs = {};
  for (const ligne of fs.readFileSync(fichier, 'utf8').split(/\r?\n/)) {
    const m = ligne.match(/^\s*([A-Z_]+)\s*=(.*)$/);
    if (m) valeurs[m[1]] = m[2].trim();
  }
  return valeurs;
}

// Dossiers où chercher Magasin : celui donné, puis à côté d'Inventaire, à la racine des disques et sur le Bureau
function trouverMagasin() {
  const candidats = [];
  if (process.argv[2]) candidats.push(process.argv[2]);
  const parents = [path.dirname(RACINE), path.join(os.homedir(), 'Desktop'), ...['C', 'D', 'E'].map((d) => `${d}:\\`)];
  for (const p of parents) {
    try {
      for (const nom of fs.readdirSync(p)) if (/magasin/i.test(nom)) candidats.push(path.join(p, nom));
    } catch { /* dossier absent */ }
  }
  return candidats.map((d) => path.join(d, 'backend', '.env')).find((f) => fs.existsSync(f));
}

if (fs.existsSync(CIBLE)) {
  console.log('  backend\\.env existe déjà : rien à faire.');
  process.exit(0);
}

const source = trouverMagasin();
if (!source) {
  console.log('  Magasin Kablem introuvable (dossier contenant backend\\.env).');
  process.exit(1);
}

const m = lireEnv(source);
const port = Number(m.PORT) === PORT_INVENTAIRE ? PORT_INVENTAIRE + 1 : PORT_INVENTAIRE;
const v = (cle) => m[cle] ?? '';
// Un chemin de certificat relatif est relatif au dossier backend de Magasin : on le rend complet
for (const cle of ['HTTPS_PFX', 'HTTPS_CERT', 'HTTPS_CLE']) {
  if (m[cle] && !path.isAbsolute(m[cle])) m[cle] = path.resolve(path.dirname(source), m[cle]);
}
const contenu = [
  `PORT=${port}`,
  `DB_HOST=${v('DB_HOST') || 'localhost'}`,
  `DB_PORT=${v('DB_PORT') || 3306}`,
  `DB_USER=${v('DB_USER') || 'root'}`,
  `DB_PASSWORD=${v('DB_PASSWORD')}`,
  'DB_NAME=inventaire_kablem',
  '',
  '# Repris du .env de Magasin Kablem (même certificat HTTPS)',
  `CORS_ORIGINES=`,
  `HTTPS_PFX=${v('HTTPS_PFX')}`,
  `HTTPS_PFX_MDP=${v('HTTPS_PFX_MDP')}`,
  `HTTPS_CERT=${v('HTTPS_CERT')}`,
  `HTTPS_CLE=${v('HTTPS_CLE')}`,
  '',
].join('\r\n');

fs.writeFileSync(CIBLE, contenu);
const https = v('HTTPS_PFX') || (v('HTTPS_CERT') && v('HTTPS_CLE'));
console.log(`  backend\\.env créé à partir de : ${source}`);
console.log(`  Port Inventaire : ${port} (Magasin : ${m.PORT || 3000}) - base : inventaire_kablem`);
console.log(`  HTTPS : ${https ? 'oui, même certificat que Magasin' : 'NON (pas de certificat dans le .env de Magasin) : la caméra des téléphones ne marchera pas'}`);
