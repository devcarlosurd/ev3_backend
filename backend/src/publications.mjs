import { HttpError } from './errors.mjs';

// Agrega el nombre del propietario a los datos del artículo.
const select = 'SELECT p.*, u.nombre AS propietario FROM publicaciones p JOIN usuarios u ON u.id = p.usuarioId';

export function findPublication(db, id) {
  const publication = db.prepare(`${select} WHERE p.id = ?`).get(id);
  // Si el ID es válido pero no existe se responde 404.
  if (!publication) throw new HttpError(404, 'Publicación no encontrada.');
  return publication;
}

export function listPublications(db) {
  // Ordena de la publicación más nueva a la más antigua.
  return db.prepare(`${select} ORDER BY p.fechaPublicacion DESC, p.id DESC`).all();
}
