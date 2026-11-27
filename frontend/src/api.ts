import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

// Describe los datos y estados que consume el catálogo.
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

// Tipa la cuenta y el JWT que devuelve el login.
export type Account = {
  id: number;
  nombre: string;
  correo: string;
  rol: 'USUARIO' | 'ADMINISTRADOR';
  estado: 'ACTIVO' | 'INACTIVO';
};
export type Session = { token: string; usuario: Account };
// Incluye el estado y los IDs de los participantes de la solicitud.
export type ItemRequest = {
  id: number;
  publicacionId: number;
  solicitanteId: number;
  propietarioId: number;
  titulo: string;
  solicitante: string;
  mensaje: string;
  fechaSolicitud: string;
  estado: 'PENDIENTE' | 'ACEPTADA' | 'RECHAZADA' | 'CANCELADA';
};
// La fecha de entrega puede ser nula mientras está pendiente.
export type Delivery = {
  id: number;
  publicacionId: number;
  propietarioId: number;
  receptorId: number;
  titulo: string;
  propietario: string;
  receptor: string;
  fechaAcuerdo: string;
  fechaEntrega: string | null;
  estado: 'PENDIENTE' | 'COMPLETADA';
};
const storageKey = 'reuse-campus.session';

// Recupera la sesión al recargar la misma pestaña.
function savedSession(): Session | null {
  try {
    const session = JSON.parse(sessionStorage.getItem(storageKey) || 'null') as Session | null;
    return session?.token && session.usuario ? session : null;
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  private readonly current = signal<Session | null>(savedSession());
  // Expone la señal de sesión en modo lectura.
  readonly session = this.current.asReadonly();

  // Actualiza la señal y la copia de sessionStorage.
  setSession(value: Session | null) {
    this.current.set(value);
    if (value) sessionStorage.setItem(storageKey, JSON.stringify(value));
    else sessionStorage.removeItem(storageKey);
  }

  async call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = this.session()?.token;
    try {
      // Convierte la respuesta observable de HttpClient en una promesa.
      return await firstValueFrom(this.http.request<T>(method, '/api' + path, {
        body,
        headers: token ? { Authorization: 'Bearer ' + token } : undefined,
      }));
    } catch (error) {
      // Un 401 protegido limpia solo la sesión que envió ese token.
      if (error instanceof HttpErrorResponse && error.status === 401 && token && !path.startsWith('/auth/login')) {
        if (this.session()?.token === token) this.setSession(null);
      }
      throw error;
    }
  }

  listPublications() {
    return this.call<Publication[]>('GET', '/publicaciones');
  }
}

// Traduce fallos de conexión y mensajes de la API para mostrarlos en pantalla.
export function message(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0 || error.status === 502 || error.status === 504) return 'No pudimos conectar con la API. Comprueba que esté en ejecución.';
    return error.error?.mensaje || 'La API no pudo completar la operación.';
  }
  return 'Ocurrió un error inesperado.';
}
