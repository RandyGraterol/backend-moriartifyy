import { Router } from 'express';
import { verifyToken, verifyAdmin } from '@middlewares/auth.js';
import {
  getNotificaciones,
  getNotificacionesNoLeidas,
  marcarLeida,
  marcarTodasLeidas,
  crearNotificacion
} from '../controllers/notificaciones.controller.js';

const router = Router();

// Rutas para usuarios autenticados
router.get('/', verifyToken, getNotificaciones);
router.get('/no-leidas', verifyToken, getNotificacionesNoLeidas);
router.put('/:id/leer', verifyToken, marcarLeida);
router.put('/leer-todas', verifyToken, marcarTodasLeidas);

// Rutas solo para admin
router.post('/', verifyToken, verifyAdmin, crearNotificacion);

export default router;
