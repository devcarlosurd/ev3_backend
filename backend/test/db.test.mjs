import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openDatabase, transaction } from '../src/db.mjs';

test('las claves foráneas y transacciones mantienen datos coherentes', t => {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  const user = db.prepare("INSERT INTO usuarios(nombre, correo, password) VALUES ('Ana', 'ana@example.test', 'prueba')");
  // Provoca un error de clave foránea y verifica la reversión del usuario.
  assert.throws(() => transaction(db, () => {
    user.run();
    db.prepare("INSERT INTO publicaciones(titulo, descripcion, categoria, modalidad, usuarioId) VALUES ('Libro', 'Usado', 'Libros', 'DONACION', 99)").run();
  }), /FOREIGN KEY/);
  assert.equal(db.prepare('SELECT COUNT(*) AS total FROM usuarios').get().total, 0);
});

test('admite varias solicitudes y bloquea duplicados pendientes y dos aceptadas', t => {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  db.exec(`
    INSERT INTO usuarios(nombre, correo, password) VALUES
      ('Ana', 'ana@example.test', 'a'), ('Beto', 'beto@example.test', 'b'), ('Cata', 'cata@example.test', 'c');
    INSERT INTO publicaciones(titulo, descripcion, categoria, modalidad, usuarioId)
      VALUES ('Libro', 'Usado', 'Libros', 'DONACION', 1);
    INSERT INTO solicitudes(publicacionId, solicitanteId, mensaje) VALUES (1, 2, 'Hola'), (1, 3, 'Me sirve');
  `);
  // El índice rechaza duplicados pendientes y dos solicitudes aceptadas.
  const entry = db.prepare("INSERT INTO solicitudes(publicacionId, solicitanteId, mensaje) VALUES (1, 2, 'De nuevo')");
  assert.throws(() => entry.run(), /UNIQUE/);
  db.exec("UPDATE solicitudes SET estado = 'ACEPTADA' WHERE id = 1");
  assert.throws(() => db.exec("UPDATE solicitudes SET estado = 'ACEPTADA' WHERE id = 2"), /UNIQUE/);
});
