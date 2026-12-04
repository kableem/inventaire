// Création de la base de test inventaire_kablem_test : schéma complet + migrations.
// Appelé avant les tests (globalSetup). Refuse de toucher une base qui ne finit pas par _test.
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const mysql = require('mysql2/promise');

const BASE = 'inventaire_kablem_test';

module.exports = async function creerBaseDeTest() {
  if (!BASE.endsWith('_test')) throw new Error('Les tests ne tournent que sur une base _test');
  const c = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });
  const dossier = path.join(__dirname, '..', 'database');
  const lire = (f) => fs.readFileSync(path.join(dossier, f), 'utf8').replace(/\binventaire_kablem\b/g, BASE);
  await c.query(`DROP DATABASE IF EXISTS ${BASE}`);
  await c.query(lire('schema.sql'));
  for (const f of fs.readdirSync(path.join(dossier, 'migrations')).filter((f) => f.endsWith('.sql')).sort()) {
    await c.query(lire(path.join('migrations', f)));
  }
  await c.end();
};
