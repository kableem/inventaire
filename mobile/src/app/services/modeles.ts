// Un ticket scanné : les informations lues dans son QR
export interface Ticket {
  id: number;
  date_heure: string; // Date/Heure du ticket, telle qu'imprimée (jj/mm/aaaa hh:mm:ss)
  reference: string | null;
  quantite: number | null;
  odl: string | null;
  machine: string | null;
  qr_brut: string;
  scanne_le: string; // quand il a été scanné la 1re fois
}

// Réponse du serveur à un scan
export interface ResultatScan {
  statut: 'nouveau' | 'deja_traite';
  ticket: Ticket;
}
