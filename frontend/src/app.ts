import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  template: `
    <header class="masthead">
      <a routerLink="/" class="wordmark">ReUse Campus</a>
      <nav aria-label="Navegación principal"><a routerLink="/">Explorar</a></nav>
    </header>
    <main><router-outlet /></main>
  `,
})
export class App {}
