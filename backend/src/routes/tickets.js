const express = require('express');
const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const db = require('../db');
const { lireTicket } = require('../ticket');

const router = express.Router();

// date_heure renvoyée telle qu'imprimée sur le ticket (pas de décalage horaire)
const COLONNES = `id, DATE_FORMAT(date_heure, '%d/%m/%Y %H:%i:%s') AS date_heure, reference, quantite, odl, machine, qr_brut, scanne_le`;

const ticketParDateHeure = async (dateHeure) => {
  const [[t]] = await db.query(`SELECT ${COLONNES} FROM tickets WHERE date_heure = ?`, [dateHeure]);
  return t ?? null;
};

// POST /api/tickets { qr } : scan d'un ticket depuis le téléphone
//   201 { statut: 'nouveau', ticket }      : enregistré, il apparaît sur le web
//   200 { statut: 'deja_traite', ticket }  : cette date/heure est déjà enregistrée, rien n'est ajouté
//   400                                     : pas de date/heure dans le QR
router.post('/', async (req, res, next) => {
  try {
    const qr = String(req.body?.qr ?? '').trim();
    const t = lireTicket(qr);
    if (!t) return res.status(400).json({ message: 'QR non reconnu : pas de date/heure dedans.' });
    try {
      await db.query(
        'INSERT INTO tickets (date_heure, reference, quantite, odl, machine, qr_brut) VALUES (?, ?, ?, ?, ?, ?)',
        [t.date_heure, t.reference, t.quantite, t.odl, t.machine, qr]
      );
      return res.status(201).json({ statut: 'nouveau', ticket: await ticketParDateHeure(t.date_heure) });
    } catch (e) {
      if (e.code !== 'ER_DUP_ENTRY') throw e;
    }
    res.status(200).json({ statut: 'deja_traite', ticket: await ticketParDateHeure(t.date_heure) });
  } catch (err) { next(err); }
});

// GET /api/tickets : tickets scannés, le plus récent d'abord, avec les totaux
router.get('/', async (req, res, next) => {
  try {
    const [tickets] = await db.query(`SELECT ${COLONNES} FROM tickets ORDER BY id DESC LIMIT 5000`);
    const [[s]] = await db.query(
      'SELECT COUNT(*) AS tickets, COALESCE(SUM(quantite), 0) AS pieces, COUNT(DISTINCT reference) AS `references` FROM tickets'
    );
    res.json({ tickets, stats: { tickets: Number(s.tickets), pieces: Number(s.pieces), references: Number(s.references) } });
  } catch (err) { next(err); }
});

// ---------- Exports : tous les tickets en Excel ou en PDF ----------
const deux = (n) => String(n).padStart(2, '0');
const dateFr = (d) => {
  const x = new Date(d);
  return `${deux(x.getDate())}/${deux(x.getMonth() + 1)}/${x.getFullYear()} ${deux(x.getHours())}:${deux(x.getMinutes())}:${deux(x.getSeconds())}`;
};
const nomFichier = (ext) => {
  const d = new Date();
  return `inventaire-tickets-${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}_${deux(d.getHours())}h${deux(d.getMinutes())}.${ext}`;
};
const nombre = (n) => Number(n).toLocaleString('fr-FR').replace(/\s/g, ' ');

async function tousLesTickets() {
  const [tickets] = await db.query(`SELECT ${COLONNES} FROM tickets ORDER BY id`);
  const stats = {
    tickets: tickets.length,
    pieces: tickets.reduce((t, x) => t + (x.quantite ?? 0), 0),
    references: new Set(tickets.map((x) => x.reference).filter(Boolean)).size,
  };
  return { tickets, stats };
}

// GET /api/tickets/excel : fichier .xlsx de tous les tickets
router.get('/excel', async (req, res, next) => {
  try {
    const { tickets, stats } = await tousLesTickets();
    const classeur = new ExcelJS.Workbook();
    classeur.creator = 'Inventaire Kablem';
    const feuille = classeur.addWorksheet('Tickets', { views: [{ state: 'frozen', ySplit: 4 }] });
    const colonnes = [
      ['N°', 'id', 7], ['Date / Heure du ticket', 'date_heure', 22], ['Référence', 'reference', 20], ['Quantité', 'quantite', 11],
      ['ODL', 'odl', 16], ['Machine', 'machine', 10], ['Scanné le', 'scanne_le', 20], ['Texte du QR', 'qr_brut', 55],
    ];
    feuille.columns = colonnes.map(([, key, width]) => ({ key, width }));
    feuille.mergeCells(1, 1, 1, colonnes.length);
    feuille.getCell('A1').value = 'Inventaire Kablem · tickets scannés';
    feuille.getCell('A1').font = { bold: true, size: 15, color: { argb: 'FF06163A' } };
    feuille.getRow(1).height = 26;
    feuille.mergeCells(2, 1, 2, colonnes.length);
    feuille.getCell('A2').value = `Kab-lem Tunisia · édité le ${dateFr(new Date())} · ${stats.tickets} ticket(s) · ${nombre(stats.pieces)} pièce(s) · ${stats.references} référence(s)`;
    feuille.getCell('A2').font = { size: 10, color: { argb: 'FF5A6276' } };
    const entete = feuille.getRow(4);
    entete.values = colonnes.map(([t]) => t);
    entete.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    entete.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF06163A' } };
    entete.height = 22;
    tickets.forEach((t, k) => {
      feuille.addRow({ ...t, id: k + 1, reference: t.reference ?? '', quantite: t.quantite ?? '', odl: t.odl ?? '', machine: t.machine ?? '', scanne_le: dateFr(t.scanne_le) });
    });
    feuille.getColumn('quantite').numFmt = '#,##0';
    feuille.getColumn('reference').font = { bold: true };
    const total = feuille.addRow({ date_heure: 'TOTAL', reference: `${stats.references} référence(s)`, quantite: stats.pieces });
    total.font = { bold: true };
    total.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6F1FB' } };
    feuille.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: colonnes.length } };
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${nomFichier('xlsx')}"`);
    await classeur.xlsx.write(res);
    res.end();
  } catch (err) { next(err); }
});

// GET /api/tickets/pdf : fichier PDF de tous les tickets
router.get('/pdf', async (req, res, next) => {
  try {
    const { tickets, stats } = await tousLesTickets();
    const doc = new PDFDocument({ size: 'A4', margin: 36, bufferPages: true, info: { Title: 'Tickets scannés', Author: 'Inventaire Kablem' } });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${nomFichier('pdf')}"`);
    doc.pipe(res);
    const NUIT = '#06163a';
    const ROUGE = '#e02222';
    const BLEU = '#0c71c3';
    const VERT = '#138a4b';
    const GRIS = '#5a6276';
    const gauche = doc.page.margins.left;
    const largeur = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const bas = () => doc.page.height - doc.page.margins.bottom - 10;

    doc.rect(gauche, 30, largeur, 3).fill(ROUGE);
    doc.fillColor(NUIT).font('Helvetica-Bold').fontSize(18).text('Inventaire Kablem · tickets scannés', gauche, 44);
    doc.fillColor(GRIS).font('Helvetica').fontSize(9.5).text(`Kab-lem Tunisia · édité le ${dateFr(new Date())}`, gauche, 68, { width: largeur });
    let y = 90;

    // Totaux
    const cartes = [['Tickets', stats.tickets, NUIT], ['Pièces', stats.pieces, BLEU], ['Références', stats.references, VERT]];
    const lc = (largeur - 20) / 3;
    cartes.forEach(([titre, n, couleur], k) => {
      const x = gauche + k * (lc + 10);
      doc.roundedRect(x, y, lc, 42, 6).fill('#f4f6fa');
      doc.rect(x, y, 4, 42).fill(couleur);
      doc.fillColor(couleur).font('Helvetica-Bold').fontSize(16).text(nombre(n), x + 12, y + 6, { width: lc - 18 });
      doc.fillColor(GRIS).font('Helvetica').fontSize(8).text(titre.toUpperCase(), x + 12, y + 27, { width: lc - 18 });
    });
    y += 58;

    const colonnes = [['N°', 30, 'left'], ['Date / Heure ticket', 100, 'left'], ['Référence', 105, 'left'], ['Quantité', 55, 'right'], ['ODL', 80, 'left'], ['Machine', 45, 'left'], ['Scanné le', 100, 'left']];
    const echelle = largeur / colonnes.reduce((t, [, l]) => t + l, 0);
    const cols = colonnes.map(([t, l, a]) => [t, l * echelle, a]);
    const entete = () => {
      doc.rect(gauche, y, largeur, 18).fill(NUIT);
      let x = gauche;
      doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#ffffff');
      for (const [t, l, a] of cols) {
        doc.text(t.toUpperCase(), x + 4, y + 5.5, { width: l - 8, align: a, lineBreak: false });
        x += l;
      }
      y += 18;
    };
    const ligne = (valeurs, { gras = false, fond = null } = {}) => {
      doc.font('Helvetica').fontSize(8.5);
      const h = Math.max(...valeurs.map((v, i) => doc.heightOfString(String(v), { width: cols[i][1] - 8 })), 10) + 8;
      if (y + h > bas()) {
        doc.addPage();
        y = doc.page.margins.top;
        entete();
      }
      if (fond) doc.rect(gauche, y, largeur, h).fill(fond);
      let x = gauche;
      valeurs.forEach((v, i) => {
        doc.font(gras || i === 2 ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5).fillColor(i === 0 || i === 6 ? GRIS : '#14193a')
          .text(String(v), x + 4, y + 4, { width: cols[i][1] - 8, align: cols[i][2] });
        x += cols[i][1];
      });
      y += h;
      doc.moveTo(gauche, y).lineTo(gauche + largeur, y).lineWidth(0.5).strokeColor('#dde1ea').stroke();
    };

    if (!tickets.length) {
      doc.fillColor(GRIS).font('Helvetica').fontSize(11).text('Aucun ticket scanné pour le moment.', gauche, y);
    } else {
      entete();
      tickets.forEach((t, k) => ligne(
        [k + 1, t.date_heure, t.reference ?? t.qr_brut, t.quantite != null ? nombre(t.quantite) : '—', t.odl ?? '—', t.machine ?? '—', dateFr(t.scanne_le)],
        { fond: k % 2 ? '#f4f6fa' : null }
      ));
      ligne(['', 'TOTAL', `${stats.references} référence(s)`, nombre(stats.pieces), '', '', `${stats.tickets} ticket(s)`], { gras: true, fond: '#e6f1fb' });
    }

    const pages = doc.bufferedPageRange();
    for (let k = 0; k < pages.count; k++) {
      doc.switchToPage(pages.start + k);
      doc.page.margins.bottom = 0;
      doc.fillColor(GRIS).font('Helvetica').fontSize(8).text(`Page ${k + 1} / ${pages.count}`, gauche, doc.page.height - 24, { width: largeur, align: 'right', lineBreak: false });
    }
    doc.end();
  } catch (err) { next(err); }
});

module.exports = router;
