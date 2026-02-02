import { Router } from 'express';
import { SolicitudCancelacionController } from '@controllers/solicitudCancelacion.controller.js';
import { verifyToken, verifyAdmin } from '@middlewares/auth.js';

const router = Router();

// Todas las rutas requieren autenticación y ser admin
router.use(verifyToken);
router.use(verifyAdmin);

// Obtener todas las solicitudes
router.get('/', SolicitudCancelacionController.getAllRequests);

// Obtener conteo de pendientes
router.get('/pendientes/count', SolicitudCancelacionController.getPendingCount);

// Obtener detalle de una solicitud
router.get('/:id', SolicitudCancelacionController.getRequestById);

// Aprobar solicitud
router.post('/:id/aprobar', SolicitudCancelacionController.approveRequest);

// Rechazar solicitud
router.post('/:id/rechazar', SolicitudCancelacionController.rejectRequest);

export default router;
