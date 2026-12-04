import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { IonContent, IonHeader, IonIcon, IonToolbar } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { checkmarkCircle, closeCircle, alertCircle } from 'ionicons/icons';
import { ScannerComponent } from '../../composants/scanner.component';
import { ScanService } from '../../services/scan.service';
import { Ticket } from '../../services/modeles';

// vert = nouveau (envoyé au web) ; rouge = déjà traité (pas envoyé) ; orange = QR non reconnu / serveur injoignable
type Couleur = 'vert' | 'rouge' | 'orange';

interface Resultat {
  couleur: Couleur;
  titre: string;
  message: string;
  ticket: Ticket | null;
}

interface Ligne {
  couleur: Couleur;
  ticket: Ticket;
  heure: Date;
}

// Écran unique : scanner les tickets, sans connexion
@Component({
  selector: 'app-scan',
  standalone: true,
  imports: [DatePipe, DecimalPipe, IonContent, IonHeader, IonToolbar, IonIcon, ScannerComponent],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar class="barre">
        <div class="entete">
          <img src="assets/logo-kablem.png" alt="Kab-lem" />
          <b>Inventaire</b>
        </div>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <app-scanner [actif]="!envoi()" [couleur]="resultat()?.couleur ?? null" (lecture)="scanner($event)"></app-scanner>

      @if (resultat(); as r) {
        <div class="resultat k-apparait" [attr.data-couleur]="r.couleur">
          <div class="ligne-titre">
            <ion-icon [name]="r.couleur === 'vert' ? 'checkmark-circle' : r.couleur === 'rouge' ? 'close-circle' : 'alert-circle'"></ion-icon>
            <b>{{ r.titre }}</b>
          </div>
          <p>{{ r.message }}</p>
          @if (r.ticket; as t) {
            <dl>
              <dt>Date/Heure</dt><dd><b>{{ t.date_heure }}</b></dd>
              <dt>Référence</dt><dd><b>{{ t.reference ?? '—' }}</b></dd>
              <dt>Quantité</dt><dd>{{ t.quantite != null ? (t.quantite | number) : '—' }}</dd>
              <dt>ODL</dt><dd>{{ t.odl ?? '—' }}</dd>
              <dt>Machine</dt><dd>{{ t.machine ?? '—' }}</dd>
            </dl>
          }
        </div>
      } @else {
        <p class="aide">Visez le QR du ticket. <b class="v">Vert</b> = enregistré et envoyé au web. <b class="r">Rouge</b> = déjà traité, il n'est pas renvoyé.</p>
      }

      <div class="compteur">
        <span><i class="vert"></i><b>{{ nbNouveaux() }}</b> enregistrés</span>
        <span><i class="rouge"></i><b>{{ nbDeja() }}</b> déjà traités</span>
      </div>

      @for (l of historique(); track $index) {
        <div class="histo" [attr.data-couleur]="l.couleur">
          <span class="point"></span>
          <span class="txt">
            <b>{{ l.ticket.reference ?? l.ticket.date_heure }}</b>
            <small>{{ l.ticket.date_heure }}{{ l.ticket.quantite != null ? ' · qté ' + l.ticket.quantite : '' }}</small>
          </span>
          <span class="etat">{{ l.couleur === 'vert' ? 'Enregistré' : 'Déjà traité' }}<small>{{ l.heure | date: 'HH:mm:ss' }}</small></span>
        </div>
      }
    </ion-content>
  `,
  styles: `
    .barre { --background: var(--k-degrade-nuit); --color: #fff; border-bottom: 4px solid var(--k-rouge); }
    .entete { display: flex; align-items: center; gap: 12px; padding: calc(6px + var(--ion-safe-area-top, 0px)) 12px 8px; }
    .entete img { height: 34px; padding: 4px 8px; background: #fff; border-radius: 10px; }
    .entete b { font-size: 20px; }
    .aide { margin: 6px 4px 14px; font-size: 15.5px; color: var(--k-gris); line-height: 1.45; }
    .aide .v { color: var(--k-vert); }
    .aide .r { color: var(--k-erreur); }

    .resultat { --c: var(--k-vert); margin: 4px 0 14px; padding: 16px 18px; color: #fff; background: var(--c); border-radius: 20px; box-shadow: var(--k-ombre-forte); }
    .resultat[data-couleur='rouge'] { --c: var(--k-erreur); }
    .resultat[data-couleur='orange'] { --c: var(--k-orange); }
    .ligne-titre { display: flex; align-items: center; gap: 10px; }
    .ligne-titre ion-icon { flex: none; font-size: 40px; }
    .ligne-titre b { font-size: 28px; font-weight: 900; }
    .resultat p { margin: 8px 0 0; font-size: 16px; line-height: 1.4; }
    dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 14px; margin: 12px 0 0; padding: 12px 14px; font-size: 15.5px; color: var(--k-texte); background: #fff; border-radius: 14px; }
    dt { color: var(--k-gris); font-weight: 600; }
    dd { margin: 0; word-break: break-all; }

    .compteur { display: flex; gap: 18px; margin: 4px 4px 12px; font-size: 15px; color: var(--k-texte); }
    .compteur span { display: inline-flex; align-items: center; gap: 6px; }
    .compteur i { width: 12px; height: 12px; border-radius: 50%; }
    .compteur i.vert { background: var(--k-vert); }
    .compteur i.rouge { background: var(--k-erreur); }

    .histo { --c: var(--k-vert); display: flex; align-items: center; gap: 10px; margin-bottom: 8px; padding: 10px 12px; background: var(--k-surface); border: 1px solid var(--k-bord); border-radius: 14px; }
    .histo[data-couleur='rouge'] { --c: var(--k-erreur); }
    .point { flex: none; width: 12px; height: 12px; border-radius: 50%; background: var(--c); }
    .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .txt b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--k-nuit); }
    .txt small { color: var(--k-gris); }
    .etat { display: flex; flex-direction: column; align-items: flex-end; font-weight: 700; font-size: 13px; color: var(--c); }
    .etat small { font-weight: 400; color: var(--k-gris); }
  `,
})
export class ScanPage {
  private service = inject(ScanService);
  private audio: AudioContext | null = null;

  readonly envoi = signal(false);
  readonly resultat = signal<Resultat | null>(null);
  readonly historique = signal<Ligne[]>([]);
  readonly nbNouveaux = computed(() => this.historique().filter((l) => l.couleur === 'vert').length);
  readonly nbDeja = computed(() => this.historique().filter((l) => l.couleur === 'rouge').length);

  constructor() {
    addIcons({ checkmarkCircle, closeCircle, alertCircle });
  }

  scanner(qr: string): void {
    this.envoi.set(true);
    this.service.scanner(qr).subscribe({
      next: (r) => {
        this.envoi.set(false);
        const t = r.ticket;
        if (r.statut === 'nouveau') {
          this.afficher({ couleur: 'vert', titre: 'Enregistré', message: 'Ticket envoyé sur le web.', ticket: t });
        } else {
          const quand = new Date(t.scanne_le);
          const date = quand.toLocaleDateString('fr-FR');
          const heure = quand.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          this.afficher({ couleur: 'rouge', titre: 'Déjà traité', message: `Ce ticket a déjà été scanné le ${date} à ${heure}. Il n’est pas renvoyé sur le web.`, ticket: t });
        }
        this.historique.update((h) => [{ couleur: r.statut === 'nouveau' ? ('vert' as const) : ('rouge' as const), ticket: t, heure: new Date() }, ...h].slice(0, 30));
      },
      error: (e: HttpErrorResponse) => {
        this.envoi.set(false);
        this.afficher({
          couleur: 'orange',
          titre: 'Non enregistré',
          message: e.status === 0 || e.status === 504 ? 'Serveur injoignable : vérifiez le Wi-Fi, puis rescannez.' : (e.error?.message ?? 'Erreur : rescannez le ticket.'),
          ticket: null,
        });
      },
    });
  }

  // Résultat à l'écran, avec vibration et son (1 bip aigu = enregistré, 2 bips graves = déjà traité)
  private afficher(r: Resultat): void {
    this.resultat.set(r);
    navigator.vibrate?.(r.couleur === 'vert' ? 80 : [200, 100, 200]);
    this.bip(r.couleur);
  }

  private bip(couleur: Couleur): void {
    try {
      this.audio ??= new AudioContext();
      const sons = couleur === 'vert' ? [[1200, 0]] : couleur === 'rouge' ? [[330, 0], [330, 0.22]] : [[700, 0]];
      for (const [freq, debut] of sons) {
        const osc = this.audio.createOscillator();
        const gain = this.audio.createGain();
        osc.frequency.value = freq;
        gain.gain.value = 0.15;
        osc.connect(gain).connect(this.audio.destination);
        const t = this.audio.currentTime + debut;
        osc.start(t);
        osc.stop(t + (couleur === 'vert' ? 0.12 : 0.18));
      }
    } catch {
      // pas de son sur cet appareil
    }
  }
}
