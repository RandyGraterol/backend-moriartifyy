import { Router } from 'express';
import { SuscripcionesController } from '@controllers/suscripciones.controller.js';
import { withRoles, verifyToken } from '@middlewares/auth.js';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

// Configuración de multer para subir comprobantes
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../../uploads/comprobantes');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'comprobante-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage,
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype) || file.mimetype === 'application/pdf';
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Solo se permiten imágenes o PDF'));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB max
});

// ============ RUTAS PÚBLICAS ============

// Solicitar suscripción desde el landing page (público)
router.post('/suscripciones/solicitar', upload.single('comprobante'), SuscripcionesController.solicitarSuscripcion);

// ============ RUTAS ADMINISTRATIVAS ============

// Obtener todas las suscripciones/pagos (admin)
router.get('/suscripciones', ...withRoles('admin', 'operador'), SuscripcionesController.getSuscripciones);

// Obtener estadísticas de pagos (admin)
router.get('/suscripciones/estadisticas', ...withRoles('admin'), SuscripcionesController.getEstadisticasPagos);

// Obtener una suscripción por ID (admin)
router.get('/suscripciones/:id', ...withRoles('admin', 'operador'), SuscripcionesController.getSuscripcionById);

// Crear suscripción manual (admin)
router.post('/suscripciones', ...withRoles('admin'), SuscripcionesController.createSuscripcion);

// Aprobar pago (admin)
router.put('/suscripciones/:id/aprobar', ...withRoles('admin', 'operador'), SuscripcionesController.aprobarPago);

// Rechazar pago (admin)
router.put('/suscripciones/:id/rechazar', ...withRoles('admin', 'operador'), SuscripcionesController.rechazarPago);

// Actualizar suscripción (admin)
router.put('/suscripciones/:id', ...withRoles('admin'), SuscripcionesController.updateSuscripcion);

// Eliminar suscripción (admin)
router.delete('/suscripciones/:id', ...withRoles('admin'), SuscripcionesController.deleteSuscripcion);

// Verificar suscripciones expiradas (admin/cron)
router.post('/suscripciones/check-expired', ...withRoles('admin'), SuscripcionesController.checkExpiredSuscripciones);

// ============ RUTAS DE USUARIO ============

// Obtener suscripción de un usuario específico (usuario autenticado)
router.get('/usuarios/:id/suscripcion', verifyToken, SuscripcionesController.getSuscripcionByUsuario);

export default router;
