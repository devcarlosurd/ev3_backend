import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { Api } from './api';

// Componente raíz con navegación y salida para la vista activa.
@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  template: `
    <header class="masthead">
      <a routerLink="/" class="wordmark">ReUse Campus</a>
      <nav aria-label="Navegación principal">
        <a routerLink="/">Explorar</a>
        <a routerLink="/cuenta">{{ api.session() ? 'Mi cuenta' : 'Ingresar' }}</a>
        @if (api.session()) {
          <a routerLink="/actividad">Mi actividad</a>
          <button class="secondary" type="button" (click)="logout()">Cerrar sesión</button>
        }
      </nav>
    </header>
    <main><router-outlet /></main>
  `,
})
export class App {
  readonly api = inject(Api);
  private readonly router = inject(Router);

  // Elimina la sesión y vuelve al catálogo.
  logout() {
    this.api.setSession(null);
    void this.router.navigateByUrl('/');
  }
}
