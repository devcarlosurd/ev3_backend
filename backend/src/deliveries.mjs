import { transaction } from './db.mjs';
import { HttpError } from './errors.mjs';

// Cruza la entrega con la publicación y los dos usuarios.
const select = `
  SELECT e.*, p.titulo, p.estado AS estadoPublicacion, p.modalidad,
    owner.nombre AS propietario, receiver.nombre AS receptor
  FROM entregas e
  JOIN publicaciones p ON p.id = e.publicacionId
  JOIN usuarios owner ON owner.id = e.propietarioId
  JOIN usuarios receiver ON receiver.id = e.receptorId
`;

function findDelivery(db, id) {
  const delivery = db.prepare(select + ' WHERE e.id = ?').get(id);
  if (!delivery) throw new HttpError(404, 'Entrega no encontrada.');
  return delivery;
}

// Lista el historial donde la cuenta es propietaria o receptora.
export function listDeliveries(db, actorId) {
  return db.prepare(select + ' WHERE e.propietarioId = ? OR e.receptorId = ? ORDER BY e.id DESC')
    .all(actorId, actorId);
}

// Solo los participantes pueden ver el detalle.
export function readDelivery(db, id, actorId) {
  const delivery = findDelivery(db, id);
  if (delivery.propietarioId !== actorId && delivery.receptorId !== actorId) {
    throw new HttpError(403, 'Esta entrega solo está visible para sus participantes.');
  }
  return delivery;
}

// Confirma la entrega y cambia el estado de la publicación en una transacción.
export function completeDelivery(db, id, actorId) {
  return transaction(db, () => {
    const delivery = findDelivery(db, id);
    // Solo quien publicó el artículo puede confirmar la entrega.
    if (delivery.propietarioId !== actorId) throw new HttpError(403, 'Solo el propietario puede confirmar la entrega.');
    // Exige una entrega pendiente con una publicación reservada.
    if (delivery.estado !== 'PENDIENTE' || delivery.estadoPublicacion !== 'RESERVADA') {
      throw new HttpError(409, 'La entrega ya no está pendiente o la publicación no está reservada.');
    }
    // Guarda el momento de entrega y marca el artículo como entregado.
    db.prepare("UPDATE entregas SET estado = 'COMPLETADA', fechaEntrega = ? WHERE id = ?")
      .run(new Date().toISOString(), id);
    db.prepare("UPDATE publicaciones SET estado = 'ENTREGADA' WHERE id = ?").run(delivery.publicacionId);
    return findDelivery(db, id);
  });
}
