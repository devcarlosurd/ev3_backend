import { signal } from '@angular/core';
import { message } from './api';

// Reúne carga, aviso y error de las acciones de una pantalla.
export class ActionState {
  readonly busy = signal(false);
  readonly error = signal('');
  readonly success = signal('');

  async run(action: () => Promise<void>, success = '') {
    // Evita iniciar dos acciones a la vez.
    if (this.busy()) return;
    this.error.set('');
    this.success.set('');
    this.busy.set(true);
    try {
      await action();
      this.success.set(success);
    } catch (error) {
      this.error.set(message(error));
    // Libera la pantalla incluso cuando falla la petición.
    } finally {
      this.busy.set(false);
    }
  }
}
