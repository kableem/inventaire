const express = require('express');
const QRCode = require('qrcode');
const { PORT_MOBILE, adressePrincipale, autresAdresses, portOuvert } = require('../adresse');

const router = express.Router();

// GET /api/telephone : adresse de l'application mobile pour le Wi-Fi actuel, et son QR code (image PNG)
//   { url, qr, mobile_lance, autres, calcule_le } ; url = null si le PC n'est connecté à aucun réseau
router.get('/', async (req, res, next) => {
  try {
    const [ip, mobile_lance] = await Promise.all([adressePrincipale(), portOuvert(PORT_MOBILE)]);
    const url = ip ? `https://${ip}:${PORT_MOBILE}` : null;
    res.json({
      url,
      qr: url ? await QRCode.toDataURL(url, { margin: 1, width: 320, color: { dark: '#06163a' } }) : null,
      mobile_lance,
      autres: autresAdresses().filter((a) => a.ip !== ip).map((a) => `https://${a.ip}:${PORT_MOBILE}`),
      calcule_le: new Date().toISOString(),
    });
  } catch (err) { next(err); }
});

module.exports = router;
