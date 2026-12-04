const request = require('supertest');
const app = require('../src/server');
const db = require('../src/db');

afterAll(() => db.end());

describe('scan des tickets (sans connexion)', () => {
  const qr = '6490936-D;100;03/12/2026,16:19:22;derog10744;12';

  test('1er scan : nouveau ; 2e scan de la même date/heure : déjà traité, rien ajouté', async () => {
    const r1 = await request(app).post('/api/tickets').send({ qr });
    expect(r1.status).toBe(201);
    expect(r1.body.statut).toBe('nouveau');
    expect(r1.body.ticket).toMatchObject({ date_heure: '03/12/2026 16:19:22', reference: '6490936-D', quantite: 100, odl: 'derog10744', machine: '12' });

    const r2 = await request(app).post('/api/tickets').send({ qr });
    expect(r2.status).toBe(200);
    expect(r2.body.statut).toBe('deja_traite');
    expect(r2.body.ticket.id).toBe(r1.body.ticket.id);
  });

  test('le web voit seulement les tickets nouveaux, avec les totaux', async () => {
    await request(app).post('/api/tickets').send({ qr: 'PAZ0007361-N1;100;03/12/2026,13:54:03;5171942;11' });
    const r = await request(app).get('/api/tickets');
    expect(r.status).toBe(200);
    expect(r.body.tickets).toHaveLength(2);
    expect(r.body.tickets[0].reference).toBe('PAZ0007361-N1');
    expect(r.body.stats).toEqual({ tickets: 2, pieces: 200, references: 2 });
  });

  test('export Excel et PDF de tous les tickets', async () => {
    const excel = await request(app).get('/api/tickets/excel').buffer(true).parse((r, fin) => {
      const morceaux = [];
      r.on('data', (m) => morceaux.push(m));
      r.on('end', () => fin(null, Buffer.concat(morceaux)));
    });
    expect(excel.status).toBe(200);
    expect(excel.headers['content-disposition']).toMatch(/attachment; filename="inventaire-tickets-.*\.xlsx"/);
    const ExcelJS = require('exceljs');
    const classeur = new ExcelJS.Workbook();
    await classeur.xlsx.load(excel.body);
    const feuille = classeur.getWorksheet('Tickets');
    expect(feuille.getRow(5).getCell(3).value).toBe('6490936-D');
    expect(feuille.getRow(7).getCell(4).value).toBe(200); // ligne TOTAL

    const pdf = await request(app).get('/api/tickets/pdf').buffer(true).parse((r, fin) => {
      const morceaux = [];
      r.on('data', (m) => morceaux.push(m));
      r.on('end', () => fin(null, Buffer.concat(morceaux)));
    });
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.body.subarray(0, 5).toString()).toBe('%PDF-');
  });

  test('QR sans date/heure : refusé', async () => {
    const r = await request(app).post('/api/tickets').send({ qr: 'bonjour' });
    expect(r.status).toBe(400);
  });
});

describe('adresse du téléphone', () => {
  test("donne l'adresse https du mobile et son QR code", async () => {
    const r = await request(app).get('/api/telephone');
    expect(r.status).toBe(200);
    if (r.body.url) {
      expect(r.body.url).toMatch(/^https:\/\/\d+\.\d+\.\d+\.\d+:8100$/);
      expect(r.body.qr).toMatch(/^data:image\/png;base64,/);
    }
    expect(typeof r.body.mobile_lance).toBe('boolean');
  });
});
