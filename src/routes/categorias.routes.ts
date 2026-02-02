import { Router } from 'express';
import { CategoriasController } from '@controllers/categorias.controller.js';
import { withRoles } from '@middlewares/auth.js';

const router = Router();

// Rutas públicas
router.get('/categorias/activas', CategoriasController.getCategoriasActivas);

// Rutas administrativas (solo admin puede gestionar categorías)
router.get('/categorias', ...withRoles('admin', 'operador'), CategoriasController.getCategorias);
router.get('/categorias/:id', ...withRoles('admin', 'operador'), CategoriasController.getCategoriaById);
router.post('/categorias', ...withRoles('admin'), CategoriasController.createCategoria);
router.put('/categorias/:id', ...withRoles('admin'), CategoriasController.updateCategoria);
router.patch('/categorias/:id/toggle', ...withRoles('admin'), CategoriasController.toggleCategoriaStatus);
router.delete('/categorias/:id', ...withRoles('admin'), CategoriasController.deleteCategoria);

export default router;
