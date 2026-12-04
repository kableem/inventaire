import { Component, ElementRef, OnDestroy, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { BrowserQRCodeReader } from '@zxing/browser';
import { DecodeHintType } from '@zxing/library';
import { addIcons } from 'ionicons';
import { cameraOutline, refreshOutline, flashlight, flashlightOutline, scanOutline } from 'ionicons/icons';
import { CameraService } from '../services/camera.service';

// Scanner de QR avec la caméra arrière (même principe que Magasin Kablem) :
//  - lecteur natif du téléphone (BarcodeDetector) s'il existe, sinon zxing ;
//  - seul le QR dont le centre est dans le cadre est accepté ;
//  - le même QR n'est pas relu tant qu'il reste devant la caméra (il faut l'écarter puis le représenter) ;
//  - actif = false : lecture suspendue (envoi au serveur), la caméra reste ouverte.
const INTERVALLE_MS = 120;
const PAUSE_MS = 700;
const ABSENCES_RELECTURE = 6;
const CADRE = 0.64;
const COTE_MAX = 900;

interface Zone { x: number; y: number; l: number; h: number }
interface DetecteurNatif { detect(source: HTMLVideoElement): Promise<{ rawValue: string; boundingBox: DOMRectReadOnly }[]> }
const dansZone = (z: Zone, x: number, y: number) => x >= z.x && x <= z.x + z.l && y >= z.y && y <= z.y + z.h;

async function detecteurNatif(): Promise<DetecteurNatif | null> {
  try {
    const BD = (window as unknown as { BarcodeDetector?: { new (o: { formats: string[] }): DetecteurNatif; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector;
    if (!BD || !(await BD.getSupportedFormats()).includes('qr_code')) return null;
    return new BD({ formats: ['qr_code'] });
  } catch {
    return null;
  }
}

@Component({
  selector: 'app-scanner',
  standalone: true,
  imports: [IonIcon, IonSpinner],
  template: `
    <div class="viseur" [attr.data-couleur]="couleur()" [class.suspendu]="!actif()">
      <video #video playsinline muted></video>
      @if (!erreur() && !demarrage()) {
        <div class="cadre">
          <i class="coin hg"></i><i class="coin hd"></i><i class="coin bg"></i><i class="coin bd"></i>
          @if (actif()) {
            <span class="laser"></span>
          }
        </div>
      }
      @if (demarrage()) {
        <div class="info"><ion-spinner name="crescent"></ion-spinner><span>Ouverture de la caméra…</span></div>
      }
      @if (erreur(); as e) {
        <div class="info">
          <ion-icon name="camera-outline" class="grande"></ion-icon>
          <span>{{ e }}</span>
          <button type="button" class="reessayer" (click)="reessayer()"><ion-icon name="refresh-outline"></ion-icon> Réessayer</button>
        </div>
      }
      <div class="haut"><span class="consigne"><ion-icon name="scan-outline"></ion-icon>{{ consigne() }}</span></div>
      @if (!actif()) {
        <div class="verif"><ion-spinner name="dots"></ion-spinner></div>
      }
      @if (torche() !== null) {
        <button type="button" class="rond" [class.allumee]="torche()" (click)="basculerTorche()" aria-label="Lampe">
          <ion-icon [name]="torche() ? 'flashlight' : 'flashlight-outline'"></ion-icon>
        </button>
      }
    </div>
  `,
  styles: `
    :host { display: block; position: sticky; top: 0; z-index: 20; padding-bottom: 10px; background: var(--k-fond); }
    .viseur { position: relative; overflow: hidden; width: 100%; aspect-ratio: 4 / 3; max-height: 42vh; background: radial-gradient(circle at 50% 40%, #13296b, #050d22 75%); border-radius: 24px; box-shadow: var(--k-ombre-forte); transition: box-shadow 0.2s; }
    .viseur[data-couleur='vert'] { box-shadow: 0 0 0 6px var(--k-vert), var(--k-ombre-forte); }
    .viseur[data-couleur='orange'] { box-shadow: 0 0 0 6px var(--k-orange), var(--k-ombre-forte); }
    .viseur[data-couleur='rouge'] { box-shadow: 0 0 0 6px var(--k-erreur), var(--k-ombre-forte); }
    video { width: 100%; height: 100%; object-fit: cover; }
    .suspendu video { filter: brightness(0.55); }
    .cadre { position: absolute; top: 50%; left: 50%; height: 64%; aspect-ratio: 1; transform: translate(-50%, -50%); border-radius: 16px; box-shadow: 0 0 0 999px rgba(5, 13, 34, 0.42); }
    .coin { position: absolute; width: 30px; height: 30px; border: 5px solid #fff; }
    .hg { top: -2px; left: -2px; border-right: 0; border-bottom: 0; border-radius: 16px 0 0 0; }
    .hd { top: -2px; right: -2px; border-left: 0; border-bottom: 0; border-radius: 0 16px 0 0; }
    .bg { bottom: -2px; left: -2px; border-right: 0; border-top: 0; border-radius: 0 0 0 16px; }
    .bd { bottom: -2px; right: -2px; border-left: 0; border-top: 0; border-radius: 0 0 16px 0; }
    .laser { position: absolute; left: 8%; right: 8%; height: 3px; border-radius: 3px; background: var(--k-rouge); box-shadow: 0 0 14px 3px rgba(224, 34, 34, 0.75); animation: balaye 1.8s ease-in-out infinite; }
    @keyframes balaye { 0%, 100% { top: 10%; } 50% { top: 88%; } }
    .info { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 24px; color: #fff; text-align: center; font-size: 15px; line-height: 1.4; }
    .grande { font-size: 34px; color: var(--k-jaune); }
    .haut { position: absolute; top: 10px; left: 10px; right: 10px; }
    .consigne { display: inline-flex; align-items: center; gap: 7px; padding: 7px 13px; font-size: 14.5px; font-weight: 700; color: #fff; background: rgba(6, 22, 58, 0.72); border-radius: 999px; }
    .consigne ion-icon { color: #ff6b62; }
    .verif { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); display: grid; place-items: center; width: 64px; height: 64px; background: rgba(6, 22, 58, 0.7); border-radius: 50%; }
    .verif ion-spinner { color: #fff; }
    .rond { position: absolute; right: 10px; bottom: 10px; display: grid; place-items: center; width: 48px; height: 48px; color: #fff; font-size: 22px; background: rgba(6, 22, 58, 0.72); border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 50%; }
    .rond.allumee { color: #111; background: var(--k-jaune); }
    .reessayer { display: inline-flex; align-items: center; gap: 6px; min-height: 48px; padding: 0 22px; font: inherit; font-weight: 800; color: var(--k-nuit); background: #fff; border: 0; border-radius: 999px; }
  `,
})
export class ScannerComponent implements OnDestroy {
  private camera = inject(CameraService);
  private hote = inject(ElementRef<HTMLElement>);

  readonly actif = input(true);
  readonly consigne = input('Visez le QR du ticket');
  readonly couleur = input<'vert' | 'orange' | 'rouge' | null>(null);
  readonly lecture = output<string>();

  private video = viewChild<ElementRef<HTMLVideoElement>>('video');
  private lecteur = new BrowserQRCodeReader(new Map([[DecodeHintType.TRY_HARDER, true]]));
  private natif: DetecteurNatif | null = null;
  private toile = document.createElement('canvas');
  private boucle: ReturnType<typeof setTimeout> | undefined;
  private branche = false;
  private detruit = false;
  private analyseEnCours = false;
  private finPause = 0;
  private dernier = '';
  private absences = 0;

  readonly demarrage = signal(false);
  readonly erreur = signal<string | null>(null);
  readonly torche = signal<boolean | null>(null);

  constructor() {
    addIcons({ cameraOutline, refreshOutline, flashlight, flashlightOutline, scanOutline });
    effect(() => untracked(() => void this.brancher()));
  }

  ngOnDestroy(): void {
    this.detruit = true;
    this.debrancher();
  }

  reessayer(): void {
    this.erreur.set(null);
    this.debrancher();
    void this.brancher();
  }

  async basculerTorche(): Promise<void> {
    try {
      const allumer = !this.torche();
      if (await this.camera.allumerTorche(allumer)) this.torche.set(allumer);
    } catch {
      this.torche.set(null);
    }
  }

  private async brancher(): Promise<void> {
    if (this.branche) return;
    this.branche = true;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.erreur.set("Caméra indisponible : l'application doit être ouverte en HTTPS (adresse https://…).");
      this.branche = false;
      return;
    }
    this.demarrage.set(true);
    try {
      const flux = await this.camera.prendre();
      if (this.detruit) return;
      await new Promise((r) => setTimeout(r));
      const video = this.video()?.nativeElement;
      if (!video) return;
      video.srcObject = flux;
      await video.play().catch(() => {});
      const capacites = (flux.getVideoTracks()[0]?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean };
      this.torche.set(capacites.torch ? this.camera.torche : null);
      this.natif ??= await detecteurNatif();
      this.finPause = Date.now() + 400;
      this.analyser();
    } catch (e) {
      this.branche = false;
      this.erreur.set(
        (e as Error)?.name === 'NotAllowedError'
          ? 'Accès à la caméra refusé : autorisez la caméra pour ce site, puis touchez « Réessayer ».'
          : "Impossible d'ouvrir la caméra : fermez les autres applications qui l'utilisent, puis « Réessayer »."
      );
    } finally {
      this.demarrage.set(false);
    }
  }

  private debrancher(): void {
    clearTimeout(this.boucle);
    const video = this.video()?.nativeElement;
    if (video) video.srcObject = null;
    if (this.branche) this.camera.rendre();
    this.branche = false;
  }

  private analyser = (): void => {
    if (!this.branche) return;
    this.boucle = setTimeout(this.analyser, INTERVALLE_MS);
    const video = this.video()?.nativeElement;
    if (this.analyseEnCours || !video || video.readyState < 2 || !this.actif() || Date.now() < this.finPause) return;
    if (document.hidden || this.hote.nativeElement.closest('.ion-page-hidden')) return;
    this.analyseEnCours = true;
    this.lireCadre(video)
      .then((texte) => this.vu(texte))
      .finally(() => (this.analyseEnCours = false));
  };

  // Le même QR n'est relu qu'après avoir quitté la caméra quelques images
  private vu(texte: string | null): void {
    if (!texte) {
      if (++this.absences >= ABSENCES_RELECTURE) this.dernier = '';
      return;
    }
    this.absences = 0;
    if (texte === this.dernier || !this.actif()) return;
    this.dernier = texte;
    this.finPause = Date.now() + PAUSE_MS;
    this.lecture.emit(texte);
  }

  private zoneCadre(video: HTMLVideoElement): Zone | null {
    const { videoWidth: vw, videoHeight: vh, clientWidth: ew, clientHeight: eh } = video;
    if (!vw || !vh || !ew || !eh) return null;
    const cote = (eh * CADRE) / Math.max(ew / vw, eh / vh);
    return { x: (vw - cote) / 2, y: (vh - cote) / 2, l: cote, h: cote };
  }

  private async lireCadre(video: HTMLVideoElement): Promise<string | null> {
    const zone = this.zoneCadre(video);
    if (!zone) return null;
    if (this.natif) {
      try {
        const codes = await this.natif.detect(video);
        const choix = codes
          .map((c) => ({ texte: c.rawValue.trim(), x: c.boundingBox.x + c.boundingBox.width / 2, y: c.boundingBox.y + c.boundingBox.height / 2 }))
          .find((c) => c.texte && dansZone(zone, c.x, c.y));
        return choix?.texte ?? null;
      } catch {
        this.natif = null; // lecteur natif en panne : zxing prend le relais
      }
    }
    const k = Math.min(1, COTE_MAX / zone.l);
    this.toile.width = Math.max(1, Math.round(zone.l * k));
    this.toile.height = Math.max(1, Math.round(zone.h * k));
    const ctx = this.toile.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(video, zone.x, zone.y, zone.l, zone.h, 0, 0, this.toile.width, this.toile.height);
    try {
      return this.lecteur.decodeFromCanvas(this.toile).getText().trim() || null;
    } catch {
      return null;
    }
  }
}
