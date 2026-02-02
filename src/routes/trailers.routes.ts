import { Router } from 'express';
import { TrailersController } from '../controllers/trailers.controller.js';
import { verifyToken, verifyAdmin } from '../middlewares/auth.js';

const router = Router();

/**
 * Rutas públicas
 */

// GET /api/trailers/featured - Obtener trailers destacados (público)
// IMPORTANTE: Esta ruta debe ir ANTES de /:id para evitar que "featured" se interprete como ID
router.get('/featured', TrailersController.getFeaturedTrailers);

// GET /api/trailers/most-viewed - Obtener trailers más vistos (público)
// IMPORTANTE: Esta ruta debe ir ANTES de /:id
router.get('/most-viewed', TrailersController.getMostViewed);

// GET /api/trailers/random - Obtener trailers aleatorios (público)
// IMPORTANTE: Esta ruta debe ir ANTES de /:id
router.get('/random', TrailersController.getRandom);

/**
 * Rutas protegidas (requieren autenticación de administrador)
 */

// PUT /api/trailers/order - Actualizar orden de trailers (admin)
// IMPORTANTE: Esta ruta debe ir ANTES de /:id para evitar conflictos
router.put('/order', verifyToken, verifyAdmin, TrailersController.updateOrder);

// GET /api/trailers - Obtener todos los trailers (admin)
router.get('/', verifyToken, verifyAdmin, TrailersController.getAllTrailers);

// POST /api/trailers - Crear nuevo trailer (admin)
router.post('/', verifyToken, verifyAdmin, TrailersController.createTrailer);

// GET /api/trailers/:id - Obtener trailer por ID (admin)
router.get('/:id', verifyToken, verifyAdmin, TrailersController.getTrailerById);

// PUT /api/trailers/:id - Actualizar trailer (admin)
router.put('/:id', verifyToken, verifyAdmin, TrailersController.updateTrailer);

// DELETE /api/trailers/:id - Eliminar trailer (admin)
router.delete('/:id', verifyToken, verifyAdmin, TrailersController.deleteTrailer);

// PATCH /api/trailers/:id/toggle-featured - Alternar estado destacado (admin)
router.patch('/:id/toggle-featured', verifyToken, verifyAdmin, TrailersController.toggleFeatured);

export default router;
