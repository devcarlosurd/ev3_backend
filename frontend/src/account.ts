import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Account, Api, Session, message } from './api';

@Component({
  imports: [FormsModule],
  templateUrl: './account.html',
})
export class AccountPage implements OnInit {
  readonly api = inject(Api);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  // Distingue si el mismo formulario registra o inicia sesión.
  readonly registering = signal(false);
  readonly users = signal<Account[]>([]);
  nombre = '';
  correo = '';
  password = '';
  profileName = '';

  ngOnInit() { void this.loadProfile(); }

  // Actualiza los estados de carga y mensajes de las acciones de cuenta.
  async run(action: () => Promise<void>) {
    this.error.set('');
    this.success.set('');
    this.busy.set(true);
    try { await action(); }
    catch (error) { this.error.set(message(error)); }
    finally { this.busy.set(false); }
  }

  async loadProfile() {
    if (this.api.session()) await this.run(() => this.readProfile());
  }

  private async readProfile() {
    const current = this.api.session();
    if (!current) return;
    // Refresca el perfil desde la API y conserva el token.
    const usuario = await this.api.call<Account>('GET', '/auth/perfil');
    this.api.setSession({ ...current, usuario });
    this.profileName = usuario.nombre;
    // El listado de cuentas se pide solo para administradores.
    if (usuario.rol === 'ADMINISTRADOR') await this.loadUsers();
  }

  private async loadUsers() {
    this.users.set(await this.api.call<Account[]>('GET', '/usuarios'));
  }

  enter() {
    return this.run(async () => {
      const credentials = { correo: this.correo, password: this.password };
      // Registro crea la cuenta y vuelve al formulario de ingreso.
      if (this.registering()) {
        await this.api.call<Account>('POST', '/auth/registro', { ...credentials, nombre: this.nombre });
        this.registering.set(false);
        this.password = '';
        this.success.set('Cuenta creada. Ahora puedes iniciar sesión.');
        return;
      }
      // Login guarda el token y el usuario en la sesión.
      this.api.setSession(await this.api.call<Session>('POST', '/auth/login', credentials));
      this.password = '';
      await this.readProfile();
      this.success.set('Sesión iniciada.');
    });
  }

  // Envía el nuevo nombre y actualiza el perfil que muestra la interfaz.
  saveProfile() {
    return this.run(async () => {
      const current = this.api.session();
      if (!current) return;
      const usuario = await this.api.call<Account>('PATCH', '/auth/perfil', { nombre: this.profileName });
      this.api.setSession({ ...current, usuario });
      this.profileName = usuario.nombre;
      this.success.set('Perfil actualizado.');
    });
  }

  changeState(user: Account) {
    // Invierte el estado actual para activar o desactivar una cuenta.
    const estado = user.estado === 'ACTIVO' ? 'INACTIVO' : 'ACTIVO';
    return this.run(async () => {
      await this.api.call<Account>('PATCH', '/usuarios/' + user.id, { estado });
      await this.loadUsers();
      this.success.set('Estado actualizado.');
    });
  }
}
