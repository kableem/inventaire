const { lireTicket } = require('../src/ticket');

describe('lecture du QR du ticket', () => {
  test('vrai ticket : référence ; quantité ; date,heure ; ODL ; machine', () => {
    expect(lireTicket('6490936-D;100;03/12/2026,16:19:22;derog10744;12')).toEqual({
      date_heure: '2026-12-03 16:19:22', reference: '6490936-D', quantite: 100, odl: 'derog10744', machine: '12',
    });
    expect(lireTicket('PAZ0007361-N1;100;03/12/2026,13:54:03;5171942;11')).toEqual({
      date_heure: '2026-12-03 13:54:03', reference: 'PAZ0007361-N1', quantite: 100, odl: '5171942', machine: '11',
    });
  });

  test('autre format avec une date/heure : seule la date/heure est gardée', () => {
    expect(lireTicket('Date/Heure: 03/12/2026 16:19:22')).toMatchObject({ date_heure: '2026-12-03 16:19:22', reference: null });
  });

  test('pas de date/heure valable : refusé', () => {
    expect(lireTicket('bonjour')).toBeNull();
    expect(lireTicket('')).toBeNull();
    expect(lireTicket('X;1;31/02/2026,10:00:00;O;1')).toBeNull();
  });
});
