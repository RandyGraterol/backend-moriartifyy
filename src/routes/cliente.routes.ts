import { Router } from 'express';
import { ClienteController } from '@controllers/cliente.controller.js';
import { verifyToken } from '@middlewares/auth.js';
import upload from '@utils/multer.js';

const router = Router();

// Todas las rutas requieren autenticación
router.use(verifyToken);

// Perfil del cliente
router.get('/perfil', ClienteController.getMyProfile);
router.put('/perfil', upload.single('perfil'), ClienteController.updateMyProfile);

// Cambiar contraseña
router.post('/cambiar-password', ClienteController.changePassword);

// Gestión de suscripción
router.post('/suscripcion/cancelar', ClienteController.cancelSubscription);
router.get('/suscripcion/cancelacion-pendiente', ClienteController.getCancellationRequestStatus);
router.post('/suscripcion/renovar', ClienteController.renewSubscription);
router.get('/suscripcion/historial', ClienteController.getMySubscriptionHistory);

export default router;
