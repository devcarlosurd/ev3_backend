import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture } from './fixtures.mjs';
import { createRequest, cancelRequest, listRequests, readRequest } from '../src/requests.mjs';

test('solicitudes comprueba propietario, estado, duplicados y privacidad', t => {
  const db = fixture(t);
  assert.throws(() => createRequest(db, 1, 1, 'Mi publicación'), { status: 403 });
  assert.throws(() => createRequest(db, 999, 2, 'No existe'), { status: 404 });
  // Distintos usuarios pueden solicitar un mismo artículo disponible.
  const first = createRequest(db, 1, 2, 'Me sirve para clases');
  const second = createRequest(db, 1, 3, 'Puedo retirarlo');
  assert.equal(first.estado, 'PENDIENTE');
  assert.equal(second.estado, 'PENDIENTE');
  assert.throws(() => createRequest(db, 1, 2, 'Repetida'), { status: 409 });
  assert.equal(listRequests(db, 1).length, 2);
  assert.equal(listRequests(db, 2).length, 1);
  // El solicitante no puede consultar solicitudes ajenas.
  assert.throws(() => readRequest(db, second.id, 2), { status: 403 });
  db.exec("UPDATE publicaciones SET estado = 'CANCELADA' WHERE id = 1");
  assert.throws(() => createRequest(db, 1, 2, 'No disponible'), { status: 409 });
});

// Prueba que solo el solicitante cancela y puede volver a solicitar.
test('solo un solicitante puede cancelar su solicitud pendiente', t => {
  const db = fixture(t);
  const request = createRequest(db, 1, 2, 'La usaré en el taller');
  assert.throws(() => cancelRequest(db, request.id, 1), { status: 403 });
  assert.equal(cancelRequest(db, request.id, 2).estado, 'CANCELADA');
  assert.throws(() => cancelRequest(db, request.id, 2), { status: 409 });
  assert.equal(createRequest(db, 1, 2, 'Intento nuevo').estado, 'PENDIENTE');
});
