import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Stats, Ticket, TicketsService } from '../../services/tickets';

// Les tickets scannés au téléphone apparaissent tout seuls
const RAFRAICHIR_MS = 3000;

@Component({
  selector: 'app-tickets',
  imports: [DatePipe, DecimalPipe],
  templateUrl: './tickets.html',
  styleUrl: './tickets.css',
})
export class Tickets implements OnInit, OnDestroy {
  private service = inject(TicketsService);
  private minuterie?: ReturnType<typeof setInterval>;

  readonly tickets = signal<Ticket[]>([]);
  readonly stats = signal<Stats>({ tickets: 0, pieces: 0, references: 0 });
  readonly chargement = signal(true);
  readonly erreur = signal('');
  readonly nouveaux = signal<Set<number>>(new Set()); // lignes arrivées au dernier rafraîchissement
  readonly recherche = signal('');

  // N° = ordre de scan (1 = premier ticket scanné), comme dans les exports Excel et PDF
  readonly affiches = computed(() => {
    const total = this.tickets().length;
    const r = this.recherche().trim().toLowerCase();
    return this.tickets()
      .map((t, i) => ({ ...t, n: total - i }))
      .filter((t) => !r || [t.date_heure, t.reference, t.odl, t.machine].some((v) => v?.toLowerCase().includes(r)));
  });

  ngOnInit(): void {
    this.charger();
    this.minuterie = setInterval(() => this.charger(), RAFRAICHIR_MS);
  }

  ngOnDestroy(): void {
    clearInterval(this.minuterie);
  }

  charger(): void {
    const avant = new Set(this.tickets().map((t) => t.id));
    this.service.liste().subscribe({
      next: (r) => {
        if (avant.size) this.nouveaux.set(new Set(r.tickets.filter((t) => !avant.has(t.id)).map((t) => t.id)));
        this.tickets.set(r.tickets);
        this.stats.set(r.stats);
        this.chargement.set(false);
        this.erreur.set('');
      },
      error: (e: HttpErrorResponse) => {
        this.chargement.set(false);
        this.erreur.set(e.status === 0 || e.status === 504 ? "Serveur injoignable : vérifiez que l'API est lancée." : (e.error?.message ?? 'Erreur de chargement'));
      },
    });
  }
}
