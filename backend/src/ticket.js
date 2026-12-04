// Lecture du QR du ticket produit Kablem TN.
//
// Contenu du QR (lu sur les vrais tickets) :
//     6490936-D;100;03/12/2026,16:19:22;derog10744;12
//     référence ; quantité ; date,heure ; ODL ; n° de machine
//
// La Date/Heure imprimée sur le ticket est son identifiant unique : un ticket dont la date/heure
// a déjà été scannée est « déjà traité ».
// Si le QR n'a pas exactement ce format, on cherche quand même une date/heure (jj/mm/aaaa hh:mm:ss) dedans.

const DATE_HEURE = /(\d{1,2})\/(\d{1,2})\/(\d{4})\s*[, ]\s*(\d{1,2}):(\d{2}):(\d{2})/;

const deux = (n) => String(n).padStart(2, '0');

// "2 300" ou "100" -> nombre entier positif ; null sinon
function lireQuantite(v) {
  const n = Number(String(v ?? '').replace(/[\s ]/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 && Number.isInteger(n) ? n : null;
}

// "03/12/2026,16:19:22" -> "2026-12-03 16:19:22" (format MySQL) ; null si absente ou impossible
function lireDateHeure(texte) {
  const m = DATE_HEURE.exec(String(texte ?? ''));
  if (!m) return null;
  const [j, mo, a, h, mi, s] = m.slice(1).map(Number);
  const d = new Date(a, mo - 1, j, h, mi, s);
  if (d.getFullYear() !== a || d.getMonth() !== mo - 1 || d.getDate() !== j || h > 23 || mi > 59 || s > 59) return null;
  return `${a}-${deux(mo)}-${deux(j)} ${deux(h)}:${deux(mi)}:${deux(s)}`;
}

// Renvoie { date_heure, reference, quantite, odl, machine } ; null si le QR n'a pas de date/heure valable
function lireTicket(texte) {
  const brut = String(texte ?? '').trim();
  const date_heure = lireDateHeure(brut);
  if (!date_heure) return null;

  const morceaux = brut.split(';').map((m) => m.trim());
  const champ = (i) => (morceaux[i] ? morceaux[i].slice(0, 100) : null);
  if (morceaux.length >= 5 && lireDateHeure(morceaux[2])) {
    return {
      date_heure,
      reference: champ(0)?.toUpperCase() ?? null,
      quantite: lireQuantite(morceaux[1]),
      odl: champ(3),
      machine: champ(4),
    };
  }
  return { date_heure, reference: null, quantite: null, odl: null, machine: null };
}

module.exports = { lireTicket, lireDateHeure, lireQuantite };
