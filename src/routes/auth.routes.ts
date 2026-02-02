import { Router } from 'express';
import { AuthController } from '@controllers/auth.controller.js';
import { HeartbeatController } from '@controllers/heartbeat.controller.js';
import { verifyToken } from '@middlewares/auth.js';
import upload from '@utils/multer.js';
const router = Router();

router.post('/login', AuthController.login);
router.post('/register', upload.single('perfil'), AuthController.register);
router.get('/verify', AuthController.verifyToken);
router.post('/logout', AuthController.logout);
router.get('/sesiones', AuthController.getSesiones);
router.delete('/sesiones/:sesionId', AuthController.cerrarSesion);

// Establecer contraseña para usuario nuevo (público)
router.post('/establecer-password', AuthController.establecerPassword);

// Heartbeat para mantener sesión activa
router.post('/heartbeat', verifyToken, HeartbeatController.heartbeat);

export default router;