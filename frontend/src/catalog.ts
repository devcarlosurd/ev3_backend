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
  // Activa por defecto el filtro de artículos disponibles.
  readonly availableOnly = signal(true);
  // computed rehace el filtro al cambiar los artículos o los controles.
  readonly results = computed(() => {
    const term = this.query().trim().toLocaleLowerCase('es');
    return this.items().filter(item =>
      (!this.availableOnly() || item.estado === 'DISPONIBLE') &&
      (!this.mode() || item.modalidad === this.mode()) &&
      // Busca el texto en el título, la categoría y la descripción.
      [item.titulo, item.categoria, item.descripcion].some(text => text.toLocaleLowerCase('es').includes(term)),
    );
  });

  ngOnInit() { void this.load(); }

  // Consulta el catálogo y actualiza los estados de carga y error.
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
