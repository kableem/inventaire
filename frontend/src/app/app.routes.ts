import { Routes } from '@angular/router';
import { Tickets } from './pages/tickets/tickets';

// Une seule page, sans connexion
export const routes: Routes = [
  { path: '', component: Tickets, title: 'Tickets scannés · Inventaire Kablem' },
  { path: '**', redirectTo: '' },
];
