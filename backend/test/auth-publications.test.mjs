import assert from 'node:assert/strict';
import { test } from 'node:test';
import http from 'supertest';
import { createApp } from '../src/app.mjs';
import { openDatabase } from '../src/db.mjs';

export const fields = { titulo: 'Libro de cálculo', descripcion: 'Buen estado general', categoria: 'Libros', modalidad: 'DONACION' };

test('registro, login, propiedad, edición y cancelación funcionan desde Express', async t => {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  // Supertest envía peticiones HTTP a la app con SQLite en memoria.
  const api = http(createApp(db, { secret: 'solo-para-pruebas-locales-de-reuse-campus' }));
  const datos = { nombre: 'Ana', correo: 'Ana@Example.Test', password: 'PruebaClave123' };
  // Comprueba que publicar exige sesión y el registro rechaza roles enviados.
  await api.post('/api/publicaciones').send(fields).expect(401);
  await api.post('/api/auth/registro').send({ ...datos, rol: 'ADMINISTRADOR' }).expect(400);
  const registered = (await api.post('/api/auth/registro').send(datos).expect(201)).body;
  assert.equal(registered.rol, 'USUARIO');
  assert.equal(registered.correo, 'ana@example.test');
  assert.equal('password' in registered, false);
  // Verifica que la contraseña almacenada esté procesada.
  assert.notEqual(db.prepare('SELECT password FROM usuarios WHERE id = ?').get(registered.id).password, datos.password);
  await api.post('/api/auth/registro').send(datos).expect(409);
  await api.post('/api/auth/login').send({ correo: datos.correo, password: 'clave incorrecta' }).expect(401);
  const login = (await api.post('/api/auth/login').send({ correo: datos.correo, password: datos.password }).expect(200)).body;
  const session = 'Bearer ' + login.token;
  await api.patch('/api/auth/perfil').set('Authorization', session).send({ nombre: 'Ana Paz' }).expect(200);
  // Prueba que el usuario de la sesión quede como propietario.
  const created = (await api.post('/api/publicaciones').set('Authorization', session).send(fields).expect(201)).body;
  assert.equal(created.usuarioId, registered.id);
  assert.equal(created.estado, 'DISPONIBLE');
  await api.patch(`/api/publicaciones/${created.id}`).set('Authorization', session).send({ estado: 'ENTREGADA' }).expect(400);
  const edited = (await api.patch(`/api/publicaciones/${created.id}`).set('Authorization', session).send({ titulo: 'Cálculo integral' }).expect(200)).body;
  assert.equal(edited.titulo, 'Cálculo integral');
  await api.delete(`/api/publicaciones/${created.id}`).set('Authorization', session).expect(200);
  // La cancelación conserva el registro para consultarlo.
  const history = (await api.get(`/api/publicaciones/${created.id}`).expect(200)).body;
  assert.equal(history.estado, 'CANCELADA');
});
