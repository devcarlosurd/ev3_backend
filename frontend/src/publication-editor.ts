import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, Publication } from './api';
import { ActionState } from './action-state';

@Component({
  imports: [FormsModule, RouterLink],
  templateUrl: './publication-editor.html',
})
export class PublicationEditor implements OnInit {
  private readonly api = inject(Api);
  private readonly router = inject(Router);
  // El ID de la ruta indica si se está editando un artículo existente.
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  readonly state = new ActionState();
  readonly ready = signal(!this.id);
  readonly form = { titulo: '', descripcion: '', categoria: '', modalidad: 'DONACION' };

  ngOnInit() {
    // Para publicar se usa el formulario vacío. Al editar se precarga.
    if (!this.id) return;
    void this.state.run(async () => {
      const item = await this.api.call<Publication>('GET', '/publicaciones/' + this.id);
      const user = this.api.session()?.usuario;
      // Al editar exige disponibilidad y permiso de propietario o administrador.
      if (item.estado !== 'DISPONIBLE' || (item.usuarioId !== user?.id && user?.rol !== 'ADMINISTRADOR')) {
        this.state.error.set('Solo el propietario o un administrador puede editar una publicación disponible.');
        return;
      }
      const { titulo, descripcion, categoria, modalidad } = item;
      // Rellena solo los campos editables de la publicación.
      Object.assign(this.form, { titulo, descripcion, categoria, modalidad });
      this.ready.set(true);
    });
  }

  save() {
    return this.state.run(async () => {
      const path = '/publicaciones' + (this.id ? '/' + this.id : '');
      // Usa PATCH al editar y POST al crear.
      const item = await this.api.call<Publication>(this.id ? 'PATCH' : 'POST', path, this.form);
      // Abre el artículo guardado con un aviso de éxito.
      await this.router.navigate(['/publicaciones', item.id], { queryParams: { guardada: 1 } });
    });
  }
}
