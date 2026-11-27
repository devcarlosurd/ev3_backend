import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixture } from './fixtures.mjs';
import { createRequest, decideRequest } from '../src/requests.mjs';
import { completeDelivery, listDeliveries, readDelivery } from '../src/deliveries.mjs';

test('la entrega conserva el historial y solo el propietario la completa', t => {
  const db = fixture(t);
  const request = createRequest(db, 1, 2, 'Retiro hoy');
  decideRequest(db, request.id, 1, 'ACEPTADA');
  const delivery = listDeliveries(db, 2)[0];
  assert.equal(delivery.estado, 'PENDIENTE');
  // Prueba privacidad frente a terceros y permiso del propietario para confirmar.
  assert.throws(() => readDelivery(db, delivery.id, 3), { status: 403 });
  assert.throws(() => completeDelivery(db, delivery.id, 2), { status: 403 });
  // Verifica ambos estados, fecha e historial después de confirmar.
  const finished = completeDelivery(db, delivery.id, 1);
  assert.equal(finished.estado, 'COMPLETADA');
  assert.equal(finished.estadoPublicacion, 'ENTREGADA');
  assert.ok(finished.fechaEntrega);
  assert.equal(listDeliveries(db, 2)[0].id, delivery.id);
  assert.throws(() => completeDelivery(db, delivery.id, 1), { status: 409 });
  assert.throws(() => createRequest(db, 1, 3, 'Después'), { status: 409 });
});
