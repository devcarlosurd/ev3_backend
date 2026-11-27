import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, Publication, message } from './api';

@Component({
  imports: [FormsModule, RouterLink],
  templateUrl: './catalog.html',
})
export class Catalog implements OnInit {
  readonly api = inject(Api);
  readonly items = signal<Publication[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly query = signal('');
  readonly mode = signal('');
  readonly availableOnly = signal(true);
  readonly results = computed(() => {
    const term = this.query().trim().toLocaleLowerCase('es');
    return this.items().filter(item =>
      (!this.availableOnly() || item.estado === 'DISPONIBLE') &&
      (!this.mode() || item.modalidad === this.mode()) &&
      [item.titulo, item.categoria, item.descripcion].some(text => text.toLocaleLowerCase('es').includes(term)),
    );
  });

  ngOnInit() { void this.load(); }

  async load() {
    this.loading.set(true);
    this.error.set('');
    try {
      this.items.set(await this.api.listPublications());
    } catch (error) {
      this.error.set(message(error));
    } finally {
      this.loading.set(false);
    }
  }
}
