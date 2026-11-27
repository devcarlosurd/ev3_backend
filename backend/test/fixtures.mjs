import { openDatabase } from '../src/db.mjs';

// Prepara una base en memoria con tres usuarios y un artículo.
export function fixture(t) {
  const db = openDatabase(':memory:');
  // Cierra la base al terminar cada prueba.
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
