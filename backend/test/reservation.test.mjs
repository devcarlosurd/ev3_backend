import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture } from './fixtures.mjs';
import { createRequest, decideRequest } from '../src/requests.mjs';

test('solo el propietario acepta, reserva, rechaza otras pendientes y crea una entrega', t => {
  const db = fixture(t);
  const first = createRequest(db, 1, 2, 'Primera');
  const second = createRequest(db, 1, 3, 'Segunda');
  assert.throws(() => decideRequest(db, first.id, 2, 'ACEPTADA'), { status: 403 });
  // Aceptar deja una única solicitud aceptada y genera la entrega pendiente.
  const decided = decideRequest(db, first.id, 1, 'ACEPTADA');
  assert.equal(decided.estado, 'ACEPTADA');
  assert.equal(decided.estadoPublicacion, 'RESERVADA');
  assert.equal(db.prepare('SELECT estado FROM solicitudes WHERE id = ?').get(second.id).estado, 'RECHAZADA');
  const delivery = db.prepare('SELECT * FROM entregas').get();
  assert.equal(delivery.estado, 'PENDIENTE');
  assert.equal(delivery.solicitudId, first.id);
  assert.equal(delivery.propietarioId, 1);
  assert.equal(delivery.receptorId, 2);
  assert.throws(() => decideRequest(db, second.id, 1, 'ACEPTADA'), { status: 409 });
  assert.throws(() => createRequest(db, 1, 3, 'Otra vez'), { status: 409 });
});

test('si falla crear la entrega, SQLite revierte toda la reserva', t => {
  const db = fixture(t);
  const first = createRequest(db, 1, 2, 'Primera');
  createRequest(db, 1, 3, 'Segunda');
  // Simula un error al insertar la entrega.
  db.exec(`
    CREATE TRIGGER fallo_entrega BEFORE INSERT ON entregas BEGIN
      SELECT RAISE(ABORT, 'fallo simulado');
    END
  `);
  // Comprueba que el fallo revierta publicación y solicitudes.
  assert.throws(() => decideRequest(db, first.id, 1, 'ACEPTADA'), /fallo simulado/);
  assert.equal(db.prepare('SELECT estado FROM publicaciones WHERE id = 1').get().estado, 'DISPONIBLE');
  assert.deepEqual(db.prepare('SELECT estado FROM solicitudes ORDER BY id').all().map(item => item.estado), ['PENDIENTE', 'PENDIENTE']);
});

// Rechazar deja el artículo disponible y no crea entrega.
test('rechazar una solicitud mantiene la publicación disponible', t => {
  const db = fixture(t);
  const first = createRequest(db, 1, 2, 'Primera');
  const decided = decideRequest(db, first.id, 1, 'RECHAZADA');
  assert.equal(decided.estado, 'RECHAZADA');
  assert.equal(decided.estadoPublicacion, 'DISPONIBLE');
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM entregas').get().total, 0);
});
