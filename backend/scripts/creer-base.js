// Crée la base inventaire_kablem en une commande : schema.sql (tables, compte admin / admin)
// puis les migrations de database/migrations/, dans l'ordre.
// Refuse de toucher une base qui contient déjà des tables, sauf avec --remplacer (la base est alors effacée).
//   npm run base                              (depuis la racine)
//   node backend/scripts/creer-base.js --remplacer
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), quiet: true });
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const BASE = process.env.DB_NAME || 'inventaire_kablem';
const DOSSIER = path.join(__dirname, '..', 'database');
const remplacer = process.argv.includes('--remplacer');

const lire = (fichier) => fs.readFileSync(path.join(DOSSIER, fichier), 'utf8').replace(/\binventaire_kablem\b/g, BASE);
const migrations = () => fs.readdirSync(path.join(DOSSIER, 'migrations')).filter((f) => f.endsWith('.sql')).sort();

(async () => {
  if (process.env.DB_PASSWORD === undefined) {
    throw new Error('backend/.env manquant : copiez backend/.env.example en backend/.env et remplissez DB_PASSWORD.');
  }
  const c = await mysql.createConnection({
    host: process.env.DB_HOST, port: process.env.DB_PORT, user: process.env.DB_USER,
    password: process.env.DB_PASSWORD, multipleStatements: true,
  });
  try {
    const [[{ n }]] = await c.query('SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = ?', [BASE]);
    if (n && !remplacer) {
      throw new Error(`La base ${BASE} existe déjà (${n} tables) : rien n'est fait. Pour l'effacer et la recréer : node backend/scripts/creer-base.js --remplacer`);
    }
    if (n) await c.query(`DROP DATABASE \`${BASE}\``);
    await c.query(lire('schema.sql'));
    for (const f of migrations()) {
      await c.query(lire(path.join('migrations', f)));
      console.log(`    ${f}`);
    }
  } finally {
    await c.end();
  }
  console.log(`Base ${BASE} prête.`);
})().catch((e) => {
  console.error('Erreur :', e.message);
  process.exitCode = 1;
});
