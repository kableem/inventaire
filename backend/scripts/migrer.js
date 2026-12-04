// Applique les migrations de database/migrations/ sur la base existante (elles ne font qu'ajouter :
// CREATE TABLE IF NOT EXISTS…), sans rien effacer.
//   npm run migrer      (depuis la racine)
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), quiet: true });
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const BASE = process.env.DB_NAME || 'inventaire_kablem';
const DOSSIER = path.join(__dirname, '..', 'database', 'migrations');

(async () => {
  const c = await mysql.createConnection({
    host: process.env.DB_HOST, port: process.env.DB_PORT, user: process.env.DB_USER,
    password: process.env.DB_PASSWORD, multipleStatements: true,
  });
  try {
    for (const f of fs.readdirSync(DOSSIER).filter((f) => f.endsWith('.sql')).sort()) {
      await c.query(fs.readFileSync(path.join(DOSSIER, f), 'utf8').replace(/\binventaire_kablem\b/g, BASE));
      console.log(`    ${f}`);
    }
  } finally {
    await c.end();
  }
  console.log(`Base ${BASE} à jour.`);
})().catch((e) => {
  console.error('Erreur :', e.message);
  process.exitCode = 1;
});
