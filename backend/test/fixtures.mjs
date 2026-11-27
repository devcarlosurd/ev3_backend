import { openDatabase } from '../src/db.mjs';

export function fixture(t) {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  db.exec(`
    INSERT INTO usuarios(id, nombre, correo, password) VALUES
      (1, 'Ana', 'ana@example.test', 'ficticio'),
      (2, 'Beto', 'beto@example.test', 'ficticio'),
      (3, 'Cata', 'cata@example.test', 'ficticio');
    INSERT INTO publicaciones(id, titulo, descripcion, categoria, modalidad, usuarioId)
      VALUES (1, 'Libro', 'En buen estado', 'Libros', 'DONACION', 1);
  `);
  return db;
}
