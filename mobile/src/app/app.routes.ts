import { Routes } from '@angular/router';

// Un seul écran, sans connexion
export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/scan/scan.page').then((m) => m.ScanPage) },
  { path: '**', redirectTo: '' },
];
