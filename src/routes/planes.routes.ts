import { Router } from 'express';
import { PlanesController } from '@controllers/planes.controller.js';
import { withRoles } from '@middlewares/auth.js';

const router = Router();

// Rutas públicas
router.get('/planes/activos', PlanesController.getPlanesActivos);

// Rutas administrativas (solo admin puede gestionar planes)
router.get('/planes', ...withRoles('admin'), PlanesController.getPlanes);
router.get('/planes/:id', ...withRoles('admin'), PlanesController.getPlanById);
router.post('/planes', ...withRoles('admin'), PlanesController.createPlan);
router.put('/planes/:id', ...withRoles('admin'), PlanesController.updatePlan);
router.delete('/planes/:id', ...withRoles('admin'), PlanesController.deletePlan);

export default router;
