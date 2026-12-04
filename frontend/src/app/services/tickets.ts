import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

// Un ticket scanné : les informations lues dans son QR
export interface Ticket {
  id: number;
  date_heure: string; // Date/Heure du ticket, telle qu'imprimée (jj/mm/aaaa hh:mm:ss)
  reference: string | null;
  quantite: number | null;
  odl: string | null;
  machine: string | null;
  qr_brut: string;
  scanne_le: string;
}

export interface Stats {
  tickets: number;
  pieces: number;
  references: number;
}

// Adresse de l'application mobile pour le Wi-Fi actuel du PC
export interface Telephone {
  url: string | null;
  qr: string | null; // image PNG (data:…)
  mobile_lance: boolean;
  autres: string[];
  calcule_le: string;
}

@Injectable({ providedIn: 'root' })
export class TicketsService {
  private http = inject(HttpClient);

  liste(): Observable<{ tickets: Ticket[]; stats: Stats }> {
    return this.http.get<{ tickets: Ticket[]; stats: Stats }>('/api/tickets');
  }

  telephone(): Observable<Telephone> {
    return this.http.get<Telephone>('/api/telephone');
  }
}
