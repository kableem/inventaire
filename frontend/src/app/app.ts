import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TelephoneBouton } from './composants/telephone/telephone';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, TelephoneBouton],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {}
