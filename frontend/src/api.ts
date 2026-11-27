import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export type Publication = {
  id: number;
  titulo: string;
  descripcion: string;
  categoria: string;
  modalidad: 'DONACION' | 'INTERCAMBIO';
  estado: 'DISPONIBLE' | 'RESERVADA' | 'ENTREGADA' | 'CANCELADA';
  fechaPublicacion: string;
  usuarioId: number;
  propietario: string;
};

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  listPublications() {
    return firstValueFrom(this.http.get<Publication[]>('/api/publicaciones'));
  }
}

export function message(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0 || error.status === 502 || error.status === 504) return 'No pudimos conectar con la API. Comprueba que esté en ejecución.';
    return error.error?.mensaje || 'La API no pudo completar la operación.';
  }
  return 'Ocurrió un error inesperado.';
}
