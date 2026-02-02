import { Router } from 'express';
import { DispositivosController } from '@controllers/dispositivos.controller.js';
import { requireAuth } from '@middlewares/auth.js';

const router = Router();

// Todas las rutas requieren autenticación
// GET /api/mis-dispositivos – Listar dispositivos activos del usuario
router.get('/mis-dispositivos', ...requireAuth, DispositivosController.getMyDevices);

// DELETE /api/mis-dispositivos/:sessionId – Cerrar sesión remota específica
router.delete('/mis-dispositivos/:sessionId', ...requireAuth, DispositivosController.closeRemoteSession);

// DELETE /api/mis-dispositivos – Cerrar todas las sesiones (logout global)
router.delete('/mis-dispositivos', ...requireAuth, DispositivosController.closeAllOtherSessions);

// GET /api/mi-consumo – Obtener estadísticas de uso del usuario
router.get('/mi-consumo', ...requireAuth, DispositivosController.getMyUsageStats);

export default router;
