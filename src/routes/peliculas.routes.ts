import { Router } from 'express';
import upload from '@utils/multer.js';
import { PeliculasController } from '@controllers/peliculas.controller.js';
import { withRoles, verifyToken } from '@middlewares/auth.js';
import { verifyPlanAccess } from '@middlewares/planAccess.middleware.js';

const router = Router();

// Rutas de lectura con verificación de plan (opcional: usuario autenticado o anónimo)
// verifyPlanAccess maneja ambos casos: asigna plan gratuito si no hay usuario
router.get('/peliculas', verifyPlanAccess, PeliculasController.getPeliculas);
router.get('/peliculas/:id', verifyPlanAccess, PeliculasController.getPeliculaById);

// Rutas protegidas (admin/operador pueden gestionar contenido)
router.post('/peliculas', ...withRoles('admin', 'operador'), upload.single('portada'), PeliculasController.createPelicula);
router.put('/peliculas/:id', ...withRoles('admin', 'operador'), upload.single('portada'), PeliculasController.updatePelicula);
router.delete('/peliculas/:id', ...withRoles('admin', 'operador'), PeliculasController.deletePelicula);

export default router;
