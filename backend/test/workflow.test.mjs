import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import http from 'supertest';
import { createApp } from '../src/app.mjs';
import { openDatabase } from '../src/db.mjs';

test('Express ejecuta el flujo de dos solicitudes y conserva la entrega al reabrir la base', async t => {
  // Usa un archivo temporal para comprobar persistencia.
  const folder = mkdtempSync(join(tmpdir(), 'reuse-campus-test-'));
  const filename = join(folder, 'campus.sqlite');
  const secret = 'solo-para-pruebas-locales-de-reuse-campus';
  let db = openDatabase(filename);
  t.after(() => {
    db?.close();
    for (const file of readdirSync(folder)) unlinkSync(join(folder, file));
    rmdirSync(folder);
  });

  let api = http(createApp(db, { secret }));
  async function signUp(nombre) {
    const correo = nombre.toLowerCase() + '@example.test';
    const password = 'clave-solo-pruebas';
    await api.post('/api/auth/registro').send({ nombre, correo, password }).expect(201);
    const result = await api.post('/api/auth/login').send({ correo, password }).expect(200);
    return 'Bearer ' + result.body.token;
  }
  // Simula tres cuentas con sesiones independientes.
  const owner = await signUp('Ana');
  const firstGuest = await signUp('Bruno');
  const secondGuest = await signUp('Camila');
  const item = (await api.post('/api/publicaciones').set('Authorization', owner).send({
    titulo: 'Libro de cálculo', descripcion: 'Retiro en biblioteca', categoria: 'Libros', modalidad: 'DONACION',
  }).expect(201)).body;
  const path = '/api/publicaciones/' + item.id;
  const request = token => api.post(path + '/solicitudes').set('Authorization', token).send({ mensaje: 'Me interesa el artículo' });
  await request(owner).expect(403);
  const first = (await request(firstGuest).expect(201)).body;
  const second = (await request(secondGuest).expect(201)).body;
  await request(firstGuest).expect(409);
  // Prueba permisos, aceptación y rechazo de la otra solicitud.
  const decide = (id, token) => api.patch('/api/solicitudes/' + id).set('Authorization', token).send({ estado: 'ACEPTADA' });
  await decide(first.id, firstGuest).expect(403);
  await decide(first.id, owner).expect(200);
  await decide(second.id, owner).expect(409);
  const history = (await api.get('/api/solicitudes').set('Authorization', owner).expect(200)).body;
  assert.equal(history.find(row => row.id === second.id).estado, 'RECHAZADA');
  assert.equal((await api.get(path).expect(200)).body.estado, 'RESERVADA');
  await request(secondGuest).expect(409);
  const [delivery] = (await api.get('/api/entregas').set('Authorization', firstGuest).expect(200)).body;
  assert.equal(delivery.estado, 'PENDIENTE');
  // Verifica quién confirma una entrega y qué pasa al repetirla.
  const complete = token => api.patch('/api/entregas/' + delivery.id).set('Authorization', token).send({ estado: 'COMPLETADA' });
  await complete(secondGuest).expect(403);
  await complete(owner).expect(200);
  await complete(owner).expect(409);

  db.close();
  db = null;
  // Reabre el mismo archivo para verificar que se conservaron los estados.
  db = openDatabase(filename);
  api = http(createApp(db, { secret }));
  assert.equal((await api.get(path).expect(200)).body.estado, 'ENTREGADA');
  const result = (await api.get('/api/entregas/' + delivery.id).set('Authorization', firstGuest).expect(200)).body;
  assert.equal(result.estado, 'COMPLETADA');
  assert.ok(result.fechaEntrega);
});
