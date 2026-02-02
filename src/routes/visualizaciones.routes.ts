import { Router } from 'express';
import { VisualizacionesController } from '@controllers/visualizaciones.controller.js';
import { requireAuth } from '@middlewares/auth.js';

const router = Router();

/**
 * Rutas de visualizaciones - Todas requieren autenticación
 */

// POST /visualizaciones - Registrar nueva visualización
router.post('/', ...requireAuth, VisualizacionesController.registerVisualization);

// GET /visualizaciones/verificar - Verificar si puede ver contenido
router.get('/verificar', ...requireAuth, VisualizacionesController.checkCanWatch);

// GET /mis-visualizaciones - Obtener historial de visualizaciones
router.get('/mis-visualizaciones', ...requireAuth, VisualizacionesController.getMyVisualizations);

export default router;
