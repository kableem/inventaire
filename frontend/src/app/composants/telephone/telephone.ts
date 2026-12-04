import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Telephone, TicketsService } from '../../services/tickets';

// Bouton « Téléphone » de la barre du haut : ouvre une fenêtre avec le QR code de l'application mobile.
// L'adresse est recalculée à chaque ouverture et avec « Actualiser » (après un changement de Wi-Fi du PC).
@Component({
  selector: 'app-telephone',
  imports: [DatePipe],
  templateUrl: './telephone.html',
  styleUrl: './telephone.css',
})
export class TelephoneBouton {
  private service = inject(TicketsService);

  readonly ouverte = signal(false);
  readonly telephone = signal<Telephone | null>(null);
  readonly calcul = signal(false);
  readonly erreur = signal('');

  ouvrir(): void {
    this.ouverte.set(true);
    this.actualiser();
  }

  actualiser(): void {
    this.calcul.set(true);
    this.service.telephone().subscribe({
      next: (t) => {
        this.telephone.set(t);
        this.erreur.set('');
        this.calcul.set(false);
      },
      error: () => {
        this.erreur.set("Adresse introuvable : vérifiez que l'API est lancée (npm run dev).");
        this.calcul.set(false);
      },
    });
  }
}
