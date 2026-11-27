import { z } from 'zod';
import { transaction } from './db.mjs';
import { HttpError, id, parse } from './errors.mjs';
import { findPublication } from './publications.mjs';

// Define los campos editables y los límites de texto.
const fields = z.strictObject({
  titulo: z.string().trim().min(3, 'Ingresa un título de al menos 3 caracteres.').max(100),
  descripcion: z.string().trim().min(5, 'Describe el artículo en al menos 5 caracteres.').max(1000),
  categoria: z.string().trim().min(2, 'Ingresa una categoría.').max(60),
  modalidad: z.enum(['DONACION', 'INTERCAMBIO'], { error: 'Elige donación o intercambio.' }),
});

// Comprueba el permiso de propietario o administrador y la disponibilidad.
function editable(item, user) {
  if (item.usuarioId !== user.id && user.rol !== 'ADMINISTRADOR') {
    throw new HttpError(403, 'Solo el propietario o un administrador puede gestionar la publicación.');
  }
  if (item.estado !== 'DISPONIBLE') throw new HttpError(409, 'Solo se pueden modificar publicaciones disponibles.');
}

export function addPublicationActions(router, db, auth) {
  router.post('/publicaciones', auth.required, (req, res) => {
    const { titulo, descripcion, categoria, modalidad } = parse(fields, req.body);
    // Asigna el propietario desde la sesión.
    const result = db.prepare('INSERT INTO publicaciones(titulo, descripcion, categoria, modalidad, usuarioId) VALUES (?, ?, ?, ?, ?)')
      .run(titulo, descripcion, categoria, modalidad, req.user.id);
    const item = findPublication(db, result.lastInsertRowid);
    // Devuelve la publicación nueva y su URL en Location.
    res.status(201).location(`/api/publicaciones/${item.id}`).json(item);
  });
  router.patch('/publicaciones/:id', auth.required, (req, res) => {
    const itemId = id(req.params.id);
    // PATCH admite parte de los campos y exige al menos uno.
    const changes = parse(fields.partial().refine(value => Object.keys(value).length, 'Envía al menos un campo para actualizar.'), req.body);
    const item = transaction(db, () => {
      const current = findPublication(db, itemId);
      editable(current, req.user);
      // Combina los cambios con los datos que ya estaban guardados.
      const { titulo, descripcion, categoria, modalidad } = { ...current, ...changes };
      db.prepare('UPDATE publicaciones SET titulo = ?, descripcion = ?, categoria = ?, modalidad = ? WHERE id = ?')
        .run(titulo, descripcion, categoria, modalidad, itemId);
      return findPublication(db, itemId);
    });
    res.json(item);
  });
  // Cancela por estado para conservar el historial.
  router.delete('/publicaciones/:id', auth.required, (req, res) => {
    const itemId = id(req.params.id);
    const item = transaction(db, () => {
      editable(findPublication(db, itemId), req.user);
      db.prepare("UPDATE publicaciones SET estado = 'CANCELADA' WHERE id = ?").run(itemId);
      // Rechaza las solicitudes pendientes en la misma transacción.
      db.prepare("UPDATE solicitudes SET estado = 'RECHAZADA' WHERE publicacionId = ? AND estado = 'PENDIENTE'").run(itemId);
      return findPublication(db, itemId);
    });
    res.json(item);
  });
}
