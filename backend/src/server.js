const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ quiet: true });

const db = require('./db');

const app = express();
// Origines autorisées : le web, plus celles du mobile (CORS_ORIGINES dans .env, séparées par des virgules)
const ORIGINES = [
  'http://localhost:4200',
  'capacitor://localhost',
  'https://localhost',
  'http://localhost',
  ...String(process.env.CORS_ORIGINES || '').split(',').map((o) => o.trim()).filter(Boolean),
];
app.use(cors({ origin: (origine, ok) => ok(null, !origine || ORIGINES.includes(origine)) }));
app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ status: 'ok', database: 'connectée' });
  } catch (err) {
    res.status(500).json({ status: 'erreur', database: err.message });
  }
});

// Pas de connexion : le téléphone scanne, le web affiche
app.use('/api/tickets', require('./routes/tickets'));
app.use('/api/telephone', require('./routes/telephone'));

// Sur le serveur : le web et le mobile compilés (npm run build) sont servis par l'API elle-même :
// https://SERVEUR:PORT/ (web) et https://SERVEUR:PORT/mobile/ (téléphones).
const WEB = path.join(__dirname, '..', '..', 'frontend', 'dist', 'frontend', 'browser');
const MOBILE = path.join(__dirname, '..', '..', 'mobile', 'www');
if (fs.existsSync(path.join(MOBILE, 'index.html'))) {
  app.use('/mobile', express.static(MOBILE));
  app.get('/mobile/{*chemin}', (req, res) => res.sendFile(path.join(MOBILE, 'index.html')));
}
if (fs.existsSync(path.join(WEB, 'index.html'))) {
  app.use(express.static(WEB));
  app.get('/{*chemin}', (req, res, next) => (req.path.startsWith('/api') ? next() : res.sendFile(path.join(WEB, 'index.html'))));
}

// Gestion des erreurs
app.use((err, req, res, next) => {
  if (err.status && err.status < 500) return res.status(err.status).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: 'Erreur serveur', detail: err.message });
});

// Démarrage (pas pendant les tests, qui utilisent directement app). HTTPS si un certificat est dans .env.
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  const options = process.env.HTTPS_PFX
    ? { pfx: fs.readFileSync(process.env.HTTPS_PFX), passphrase: process.env.HTTPS_PFX_MDP || undefined }
    : process.env.HTTPS_CERT && process.env.HTTPS_CLE
      ? { cert: fs.readFileSync(process.env.HTTPS_CERT), key: fs.readFileSync(process.env.HTTPS_CLE) }
      : null;
  if (options) {
    require('https').createServer(options, app).listen(PORT, () => console.log(`API Inventaire Kablem : https://localhost:${PORT}/api`));
  } else {
    app.listen(PORT, () => console.log(`API Inventaire Kablem : http://localhost:${PORT}/api`));
  }
}

module.exports = app;
