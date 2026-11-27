import { transaction } from './db.mjs';
import { HttpError } from './errors.mjs';
import { findPublication } from './publications.mjs';

const select = `
  SELECT s.*, p.usuarioId AS propietarioId, p.titulo, p.estado AS estadoPublicacion,
    u.nombre AS solicitante
  FROM solicitudes s
  JOIN publicaciones p ON p.id = s.publicacionId
  JOIN usuarios u ON u.id = s.solicitanteId
`;

function findRequest(db, id) {
  const request = db.prepare(select + ' WHERE s.id = ?').get(id);
  if (!request) throw new HttpError(404, 'Solicitud no encontrada.');
  return request;
}

export function readRequest(db, id, actorId) {
  const request = findRequest(db, id);
  if (request.propietarioId !== actorId && request.solicitanteId !== actorId) {
    throw new HttpError(403, 'Esta solicitud solo está visible para sus participantes.');
  }
  return request;
}

export function listRequests(db, actorId) {
  return db.prepare(select + ' WHERE s.solicitanteId = ? OR p.usuarioId = ? ORDER BY s.id DESC')
    .all(actorId, actorId);
}

export function createRequest(db, publicationId, actorId, message) {
  return transaction(db, () => {
    const item = findPublication(db, publicationId);
    if (item.usuarioId === actorId) throw new HttpError(403, 'No puedes solicitar tu propia publicación.');
    if (item.estado !== 'DISPONIBLE') throw new HttpError(409, 'El artículo ya no está disponible.');
    const result = db.prepare(`
      INSERT INTO solicitudes(publicacionId, solicitanteId, mensaje) VALUES (?, ?, ?)
      ON CONFLICT(publicacionId, solicitanteId) WHERE estado = 'PENDIENTE' DO NOTHING
    `).run(publicationId, actorId, message);
    if (!result.changes) throw new HttpError(409, 'Ya tienes una solicitud pendiente para este artículo.');
    return findRequest(db, result.lastInsertRowid);
  });
}

export function cancelRequest(db, requestId, actorId) {
  return transaction(db, () => {
    const request = findRequest(db, requestId);
    if (request.solicitanteId !== actorId) throw new HttpError(403, 'Solo el solicitante puede cancelar.');
    if (request.estado !== 'PENDIENTE') throw new HttpError(409, 'Solo se puede cancelar una solicitud pendiente.');
    db.prepare("UPDATE solicitudes SET estado = 'CANCELADA' WHERE id = ?").run(requestId);
    return findRequest(db, requestId);
  });
}
