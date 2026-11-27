import assert from 'node:assert/strict';
import { test } from 'node:test';
import http from 'supertest';
import { createApp } from '../src/app.mjs';
import { hashPassword } from '../src/auth.mjs';
import { openDatabase } from '../src/db.mjs';

test('admin modera usuarios y la API valida el estado de cada sesión', async t => {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  const password = 'pruebas-dev-1';
  const hash = await hashPassword(password);
  const add = db.prepare('INSERT INTO usuarios(nombre, correo, password, rol) VALUES (?, ?, ?, ?)');
  const adminId = add.run('Admin', 'admin@example.test', hash, 'ADMINISTRADOR').lastInsertRowid;
  const userId = add.run('Usuario', 'usuario@example.test', hash, 'USUARIO').lastInsertRowid;
  const api = http(createApp(db, { secret: 'solo-para-pruebas-locales-de-reuse-campus' }));
  async function token(correo) {
    return 'Bearer ' + (await api.post('/api/auth/login').send({ correo, password }).expect(200)).body.token;
  }
  const user = await token('usuario@example.test');
  const admin = await token('admin@example.test');
  // Un usuario común recibe 403 al consultar cuentas.
  await api.get('/api/usuarios').set('Authorization', user).expect(403);
  const list = await api.get('/api/usuarios').set('Authorization', admin).expect(200);
  assert.equal(list.body.length, 2);
  assert.ok(list.body.every(item => !('password' in item)));
  await api.patch('/api/usuarios/' + adminId).set('Authorization', admin).send({ estado: 'INACTIVO' }).expect(403);
  // El JWT previo deja de servir cuando la cuenta queda inactiva.
  await api.patch('/api/usuarios/' + userId).set('Authorization', admin).send({ estado: 'INACTIVO' }).expect(200);
  await api.get('/api/auth/perfil').set('Authorization', user).expect(401);
  await api.patch('/api/usuarios/' + userId).set('Authorization', admin).send({ estado: 'ACTIVO' }).expect(200);
  await api.get('/api/auth/perfil').set('Authorization', user).expect(200);
});
