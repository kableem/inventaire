import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { api } from './config';
import { ResultatScan } from './modeles';

@Injectable({ providedIn: 'root' })
export class ScanService {
  private http = inject(HttpClient);

  // Envoie le texte du QR : « nouveau » (enregistré, visible sur le web) ou « deja_traite » (rien n'est ajouté)
  scanner(qr: string): Observable<ResultatScan> {
    return this.http.post<ResultatScan>(api('/tickets'), { qr });
  }
}
