import { signal } from '@angular/core';
import { message } from './api';

export class ActionState {
  readonly busy = signal(false);
  readonly error = signal('');
  readonly success = signal('');

  async run(action: () => Promise<void>, success = '') {
    if (this.busy()) return;
    this.error.set('');
    this.success.set('');
    this.busy.set(true);
    try {
      await action();
      this.success.set(success);
    } catch (error) {
      this.error.set(message(error));
    } finally {
      this.busy.set(false);
    }
  }
}
