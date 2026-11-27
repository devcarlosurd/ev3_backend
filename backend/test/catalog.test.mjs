import assert from 'node:assert/strict';
import { test } from 'node:test';
import http from 'supertest';
import { createApp } from '../src/app.mjs';
import { openDatabase } from '../src/db.mjs';

test('el catálogo devuelve relaciones y distingue IDs inválidos e inexistentes', async t => {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  db.exec(`
    INSERT INTO usuarios(nombre, correo, password) VALUES ('Ana', 'ana@example.test', 'hash ficticio');
    INSERT INTO publicaciones(titulo, descripcion, categoria, modalidad, usuarioId)
    VALUES ('Cálculo', 'Libro usado', 'Libros', 'DONACION', 1);
  `);
  const client = http(createApp(db, { secret: 'solo-para-pruebas-locales-de-reuse-campus' }));
  // Comprueba que el catálogo incluya al propietario.
  const list = await client.get('/api/publicaciones').expect(200);
  assert.equal(list.body[0].propietario, 'Ana');
  await client.get('/api/publicaciones/1').expect(200);
  // Distingue un recurso inexistente de un ID mal formado.
  await client.get('/api/publicaciones/123').expect(404);
  await client.get('/api/publicaciones/abc').expect(400);
});
