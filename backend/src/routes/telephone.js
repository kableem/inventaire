const express = require('express');
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const { PORT_MOBILE, adressePrincipale, autresAdresses, portOuvert } = require('../adresse');

const router = express.Router();

// Sur le serveur (mobile compilé + certificat HTTPS), le mobile est servi par l'API elle-même :
// https://SERVEUR:PORT/mobile/ ; sinon (PC de développement), par « npm start » sur le port 8100.
const MOBILE_COMPILE = path.join(__dirname, '..', '..', '..', 'mobile', 'www', 'index.html');
const modeServeur = () =>
  fs.existsSync(MOBILE_COMPILE) && Boolean(process.env.HTTPS_PFX || (process.env.HTTPS_CERT && process.env.HTTPS_CLE));
const adresseMobile = (ip) =>
  modeServeur() ? `https://${ip}:${process.env.PORT || 3000}/mobile/` : `https://${ip}:${PORT_MOBILE}`;

// GET /api/telephone : adresse de l'application mobile pour le Wi-Fi actuel, et son QR code (image PNG)
//   { url, qr, mobile_lance, autres, calcule_le } ; url = null si le PC n'est connecté à aucun réseau
router.get('/', async (req, res, next) => {
  try {
    const serveur = modeServeur();
    const [ip, mobile_lance] = await Promise.all([adressePrincipale(), serveur ? true : portOuvert(PORT_MOBILE)]);
    const url = ip ? adresseMobile(ip) : null;
    res.json({
      url,
      qr: url ? await QRCode.toDataURL(url, { margin: 1, width: 320, color: { dark: '#06163a' } }) : null,
      mobile_lance,
      autres: autresAdresses().filter((a) => a.ip !== ip).map((a) => adresseMobile(a.ip)),
      calcule_le: new Date().toISOString(),
    });
  } catch (err) { next(err); }
});

module.exports = router;
