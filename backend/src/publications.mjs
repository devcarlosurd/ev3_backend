import { HttpError } from './errors.mjs';

const select = 'SELECT p.*, u.nombre AS propietario FROM publicaciones p JOIN usuarios u ON u.id = p.usuarioId';

export function findPublication(db, id) {
  const publication = db.prepare(`${select} WHERE p.id = ?`).get(id);
  if (!publication) throw new HttpError(404, 'Publicación no encontrada.');
  return publication;
}

export function listPublications(db) {
  return db.prepare(`${select} ORDER BY p.fechaPublicacion DESC, p.id DESC`).all();
}
