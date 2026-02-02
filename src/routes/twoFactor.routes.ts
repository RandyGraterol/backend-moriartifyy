/**
 * Two-Factor Authentication Routes
 * 
 * Rutas para configuración y verificación de 2FA
 */

import { Router } from 'express';
import { TwoFactorController } from '@controllers/twoFactor.controller.js';
import { verifyToken } from '@middlewares/auth.js';

const router = Router();

// Rutas protegidas (requieren autenticación)
router.get('/status', verifyToken, TwoFactorController.getStatus);
router.post('/setup', verifyToken, TwoFactorController.setup);
router.post('/verify-setup', verifyToken, TwoFactorController.verifySetup);
router.post('/disable', verifyToken, TwoFactorController.disable);
router.post('/regenerate-backup-codes', verifyToken, TwoFactorController.regenerateBackupCodes);

// Ruta pública para verificar código durante login
router.post('/verify', TwoFactorController.verify);

export default router;
