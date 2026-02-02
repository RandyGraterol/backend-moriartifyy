/**
 * Operator Routes
 * Rutas específicas para el panel de operador
 */

import { Router } from 'express';
import { OperatorController } from '../controllers/operator.controller.js';
import { requireOperator } from '@middlewares/auth.js';

const router = Router();

// Dashboard stats
router.get('/dashboard', ...requireOperator, OperatorController.getDashboardStats);

// Gestión de usuarios (solo clientes)
router.get('/users', ...requireOperator, OperatorController.getUsers);
router.get('/users/:id', ...requireOperator, OperatorController.getUserDetail);
router.patch('/users/:id/toggle-status', ...requireOperator, OperatorController.toggleUserStatus);

// Actividad reciente
router.get('/activity', ...requireOperator, OperatorController.getRecentActivity);

export default router;
