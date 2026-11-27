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
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  readonly state = new ActionState();
  readonly ready = signal(!this.id);
  readonly form = { titulo: '', descripcion: '', categoria: '', modalidad: 'DONACION' };

  ngOnInit() {
    if (!this.id) return;
    void this.state.run(async () => {
      const item = await this.api.call<Publication>('GET', '/publicaciones/' + this.id);
      const user = this.api.session()?.usuario;
      if (item.estado !== 'DISPONIBLE' || (item.usuarioId !== user?.id && user?.rol !== 'ADMINISTRADOR')) {
        this.state.error.set('Solo el propietario o un administrador puede editar una publicación disponible.');
        return;
      }
      const { titulo, descripcion, categoria, modalidad } = item;
      Object.assign(this.form, { titulo, descripcion, categoria, modalidad });
      this.ready.set(true);
    });
  }

  save() {
    return this.state.run(async () => {
      const path = '/publicaciones' + (this.id ? '/' + this.id : '');
      const item = await this.api.call<Publication>(this.id ? 'PATCH' : 'POST', path, this.form);
      await this.router.navigate(['/publicaciones', item.id], { queryParams: { guardada: 1 } });
    });
  }
}
