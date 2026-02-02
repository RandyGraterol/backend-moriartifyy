import { Router } from 'express';
import upload from '@utils/multer.js';
import { SeriesController } from '@controllers/series.controller.js';
import { CapitulosController } from '@controllers/capitulos.controller.js';
import { withRoles, verifyToken } from '@middlewares/auth.js';
import { verifyPlanAccess } from '@middlewares/planAccess.middleware.js';

const router = Router();

// Series - Rutas de lectura con verificación de plan
router.get('/series', verifyPlanAccess, SeriesController.getSeries);
router.get('/series/:id', verifyPlanAccess, SeriesController.getSerieById);

// Series - Rutas protegidas (admin/operador pueden gestionar contenido)
router.post('/series', ...withRoles('admin', 'operador'), upload.single('portada'), SeriesController.createSerie);
router.put('/series/:id', ...withRoles('admin', 'operador'), upload.single('portada'), SeriesController.updateSerie);
router.delete('/series/:id', ...withRoles('admin', 'operador'), SeriesController.deleteSerie);

// Capítulos - Rutas de lectura con verificación de plan
router.get('/series/:id/capitulos', verifyPlanAccess, SeriesController.getCapitulos);

// Capítulos - Rutas protegidas (admin/operador pueden gestionar contenido)
router.post('/series/:id/capitulos', ...withRoles('admin', 'operador'), SeriesController.createCapitulo);
router.put('/series/:id/capitulos/:capituloId', ...withRoles('admin', 'operador'), SeriesController.updateCapitulo);
router.delete('/series/:id/capitulos/:capituloId', ...withRoles('admin', 'operador'), SeriesController.deleteCapitulo);

// Capítulos - Admin: Toggle premium status
router.patch('/admin/chapters/:id/premium', ...withRoles('admin'), CapitulosController.toggleChapterPremium);
router.patch('/admin/chapters/batch/premium', ...withRoles('admin'), CapitulosController.batchUpdatePremiumStatus);

export default router;
