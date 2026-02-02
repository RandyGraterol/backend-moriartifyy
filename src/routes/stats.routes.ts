/**
 * Stats Routes
 * Routes for dashboard statistics
 */

import { Router } from 'express';
import { StatsController } from '../controllers/stats.controller.js';
import { requireAdmin } from '@middlewares/auth.js';

const router = Router();

// All stats routes require authentication and admin role
router.get('/general', ...requireAdmin, StatsController.getGeneralStats);
router.get('/content', ...requireAdmin, StatsController.getContentStats);
router.get('/users', ...requireAdmin, StatsController.getUserStats);

export default router;
