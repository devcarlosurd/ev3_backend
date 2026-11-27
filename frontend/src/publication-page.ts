import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, ItemRequest, Publication } from './api';
import { ActionState } from './action-state';

@Component({
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './publication-page.html',
})
export class PublicationPage implements OnInit {
  readonly api = inject(Api);
  private readonly route = inject(ActivatedRoute);
  // Construye la ruta del artículo con el ID de la URL.
  private readonly path = '/publicaciones/' + this.route.snapshot.paramMap.get('id');
  readonly state = new ActionState();
  readonly item = signal<Publication | null>(null);
  readonly requested = signal(false);
  readonly saved = this.route.snapshot.queryParamMap.has('guardada');
  // Muestra los controles a propietario o administrador si el artículo está disponible.
  readonly canEdit = computed(() => {
    const item = this.item();
    const user = this.api.session()?.usuario;
    return item?.estado === 'DISPONIBLE' && user && (user.id === item.usuarioId || user.rol === 'ADMINISTRADOR');
  });
  mensaje = '';

  ngOnInit() {
    void this.state.run(async () => {
      this.item.set(await this.api.call<Publication>('GET', this.path));
      if (!this.api.session()) return;
      const current = this.api.session()?.usuario.id;
      // Consulta si el usuario ya tiene una solicitud pendiente para este artículo.
      const requests = await this.api.call<ItemRequest[]>('GET', '/solicitudes');
      this.requested.set(requests.some(item =>
        item.publicacionId === this.item()?.id && item.solicitanteId === current && item.estado === 'PENDIENTE'));
    });
  }

  // Envía el mensaje y actualiza el indicador de solicitud pendiente.
  ask() {
    return this.state.run(async () => {
      await this.api.call<ItemRequest>('POST', this.path + '/solicitudes', { mensaje: this.mensaje });
      this.requested.set(true);
      this.mensaje = '';
    }, 'Solicitud enviada.');
  }

  // Confirma la cancelación y actualiza el artículo con la respuesta.
  cancel() {
    if (!window.confirm('¿Cancelar esta publicación y cerrar sus solicitudes pendientes?')) return;
    void this.state.run(async () => {
      this.item.set(await this.api.call<Publication>('DELETE', this.path));
    }, 'Publicación cancelada.');
  }
}
