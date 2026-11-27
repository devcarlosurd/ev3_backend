import { z } from 'zod';
import { id, parse } from './errors.mjs';
import { cancelRequest, createRequest, decideRequest, listRequests, readRequest } from './requests.mjs';
import { completeDelivery, listDeliveries, readDelivery } from './deliveries.mjs';

// Valida mensaje, decisión de solicitud y confirmación de entrega.
const newRequest = z.strictObject({ mensaje: z.string().trim().min(3, 'Escribe un mensaje de al menos 3 caracteres.').max(500) });
const decision = z.strictObject({ estado: z.enum(['ACEPTADA', 'RECHAZADA', 'CANCELADA']) });
const confirmation = z.strictObject({ estado: z.literal('COMPLETADA') });

export function addWorkflowRoutes(router, db, auth) {
  // Pasa la identidad de la sesión para filtrar por participante.
  router.get('/solicitudes', auth.required, (req, res) => res.json(listRequests(db, req.user.id)));
  router.get('/solicitudes/:id', auth.required, (req, res) => res.json(readRequest(db, id(req.params.id), req.user.id)));
  // Una solicitud nueva responde 201 con su URL.
  router.post('/publicaciones/:id/solicitudes', auth.required, (req, res) => {
    const { mensaje } = parse(newRequest, req.body);
    const request = createRequest(db, id(req.params.id), req.user.id, mensaje);
    res.status(201).location(`/api/solicitudes/${request.id}`).json(request);
  });
  router.patch('/solicitudes/:id', auth.required, (req, res) => {
    const { estado } = parse(decision, req.body);
    const requestId = id(req.params.id);
    // Separa la cancelación del solicitante de la decisión del propietario.
    const result = estado === 'CANCELADA'
      ? cancelRequest(db, requestId, req.user.id)
      : decideRequest(db, requestId, req.user.id, estado);
    res.json(result);
  });
  // Lista o consulta entregas visibles para el usuario.
  router.get('/entregas', auth.required, (req, res) => res.json(listDeliveries(db, req.user.id)));
  router.get('/entregas/:id', auth.required, (req, res) => res.json(readDelivery(db, id(req.params.id), req.user.id)));
  // Valida COMPLETADA y delega la confirmación al dominio.
  router.patch('/entregas/:id', auth.required, (req, res) => {
    parse(confirmation, req.body);
    res.json(completeDelivery(db, id(req.params.id), req.user.id));
  });
}
