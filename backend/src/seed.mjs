import { hashPassword } from './auth.mjs';
import { openDatabase, transaction } from './db.mjs';

const password = process.env.DEMO_PASSWORD;
if (!password || password.length < 8 || password.length > 128) {
  throw new Error('Configura DEMO_PASSWORD con entre 8 y 128 caracteres en backend/.env.');
}

const accounts = [
  ['Administración', 'admin@reuse.example', 'ADMINISTRADOR'],
  ['Ana Torres', 'ana@reuse.example', 'USUARIO'],
  ['Bruno Díaz', 'bruno@reuse.example', 'USUARIO'],
  ['Camila Pérez', 'camila@reuse.example', 'USUARIO'],
];
const hashes = await Promise.all(accounts.map(() => hashPassword(password)));
const db = openDatabase();

try {
  transaction(db, () => {
    const add = db.prepare('INSERT INTO usuarios(nombre, correo, password, rol) VALUES (?, ?, ?, ?) ON CONFLICT(correo) DO NOTHING');
    const user = db.prepare('SELECT id, rol, estado FROM usuarios WHERE correo = ?');
    for (const [index, [nombre, correo, rol]] of accounts.entries()) {
      add.run(nombre, correo, hashes[index], rol);
      const existing = user.get(correo);
      if (existing.rol !== rol || existing.estado !== 'ACTIVO') {
        throw new Error(`La cuenta de demostración ${correo} ya está ocupada o inactiva.`);
      }
    }
    const owner = user.get('ana@reuse.example').id;
    const find = db.prepare('SELECT id FROM publicaciones WHERE titulo = ? AND usuarioId = ?');
    const publish = db.prepare('INSERT INTO publicaciones(titulo, descripcion, categoria, modalidad, usuarioId) VALUES (?, ?, ?, ?, ?)');
    for (const item of [
      ['Libro de cálculo', 'Edición con ejercicios resueltos. Retiro en biblioteca.', 'Libros', 'DONACION'],
      ['Calculadora científica', 'Funciona correctamente. Busco materiales de dibujo técnico para intercambio.', 'Accesorios', 'INTERCAMBIO'],
      ['Cuaderno cuadriculado', 'Quedan 70 hojas libres.', 'Materiales', 'DONACION'],
    ]) {
      if (!find.get(item[0], owner)) publish.run(...item, owner);
    }
  });
  console.log('Cuentas y publicaciones demo disponibles. Usa la clave local que elegiste en DEMO_PASSWORD.');
} finally {
  db.close();
}
