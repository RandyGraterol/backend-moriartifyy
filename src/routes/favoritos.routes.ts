import { Router } from 'express';
import { FavoritosController } from '../controllers/favoritos.controller.js';
import { verifyToken } from '../middlewares/auth.js';

const router = Router();

// GET /mis-favoritos - Obtener todos los favoritos del usuario
router.get('/mis-favoritos', verifyToken, FavoritosController.getMisFavoritos);

// POST /favoritos - Agregar a favoritos
router.post('/favoritos', verifyToken, FavoritosController.addFavorito);

// POST /favoritos/toggle - Toggle favorito (agregar/quitar)
router.post('/favoritos/toggle', verifyToken, FavoritosController.toggleFavorito);

// DELETE /favoritos/:id - Eliminar favorito
router.delete('/favoritos/:id', verifyToken, FavoritosController.removeFavorito);

// GET /favoritos/check/:tipo/:contenidoId - Verificar si es favorito
router.get('/favoritos/check/:tipo/:contenidoId', verifyToken, FavoritosController.checkFavorito);

export default router;
