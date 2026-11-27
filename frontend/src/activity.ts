import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, Delivery, ItemRequest, Publication } from './api';
import { ActionState } from './action-state';

@Component({
  imports: [DatePipe, RouterLink],
  templateUrl: './activity.html',
})
export class Activity implements OnInit {
  readonly api = inject(Api);
  readonly state = new ActionState();
  readonly requests = signal<ItemRequest[]>([]);
  readonly deliveries = signal<Delivery[]>([]);
  readonly publications = signal<Publication[]>([]);
  readonly accountId = computed(() => this.api.session()?.usuario.id);

  ngOnInit() { void this.state.run(() => this.reload()); }

  private async reload() {
    const [requests, deliveries, publications] = await Promise.all([
      this.api.call<ItemRequest[]>('GET', '/solicitudes'),
      this.api.call<Delivery[]>('GET', '/entregas'),
      this.api.listPublications(),
    ]);
    this.requests.set(requests);
    this.deliveries.set(deliveries);
    this.publications.set(publications.filter(item => item.usuarioId === this.accountId()));
  }

  decide(request: ItemRequest, estado: 'ACEPTADA' | 'RECHAZADA' | 'CANCELADA') {
    if (estado === 'ACEPTADA' && !window.confirm('Al aceptar, las otras solicitudes pendientes se rechazarán. ¿Continuar?')) return;
    void this.state.run(async () => {
      await this.api.call<ItemRequest>('PATCH', '/solicitudes/' + request.id, { estado });
      await this.reload();
    }, 'Solicitud actualizada.');
  }

  confirm(delivery: Delivery) {
    if (!window.confirm('¿Confirmas que el artículo fue entregado?')) return;
    void this.state.run(async () => {
      await this.api.call<Delivery>('PATCH', '/entregas/' + delivery.id, { estado: 'COMPLETADA' });
      await this.reload();
    }, 'Entrega confirmada.');
  }
}
