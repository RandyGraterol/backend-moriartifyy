import { Router, Request, Response } from 'express';
import { UsersController } from '@controllers/users.controller.js';
import upload from '@utils/multer.js';
import { verifyToken, withRoles, requireAuth } from "@middlewares/auth.js";
import { Suscripcion, Plan, Descarga, Sesion } from '@models/index.js';
import { PlanAccessService } from '@services/planAccess.service.js';
import { Op } from 'sequelize';

const router = Router();

// Rutas administrativas (solo admin puede gestionar usuarios)
router.get('/usuarios', ...withRoles('admin'), UsersController.getUsuarios);
router.get('/usuarios/:id', ...withRoles('admin'), UsersController.getUsuarioById);
router.put('/usuarios/:id', ...withRoles('admin'), upload.single('perfil'), UsersController.updateUsuario);
router.delete('/usuarios/:id', ...withRoles('admin'), UsersController.deleteUsuarioSafe);
router.post('/usuarios/delete-multiple', ...withRoles('admin'), UsersController.deleteMultipleUsuarios);
router.patch('/usuarios/:id/status', ...withRoles('admin'), UsersController.updateUsuarioStatus);
router.patch('/usuarios/:id/rol', ...withRoles('admin'), UsersController.updateUsuarioRole);

// Endpoint para obtener información del plan del usuario actual
router.get('/mi-plan', ...requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.id;
    const mesActual = new Date().toISOString().slice(0, 7);

    // Obtener suscripción activa con plan
    const suscripcionActiva = await Suscripcion.findOne({
      where: {
        usuario_id: userId,
        status: true,
        estado_pago: 'aprobado',
        fecha_fin: { [Op.gte]: new Date() }
      },
      include: [{ model: Plan, as: 'planDeSuscripcion' }],
      order: [['fecha_fin', 'DESC']]
    });

    const planActivo = (suscripcionActiva as any)?.planDeSuscripcion;
    
    // Plan gratuito por defecto si no hay suscripción activa
    const planGratisDefault = {
      id: 0,
      nombre: 'Gratis',
      nivel: 0,
      contenido_premium: false,
      precio: 0,
      calidad_max: 'SD',
      max_descargas: 0,
      max_dispositivos: 1,
      max_visualizaciones: 10
    };
    
    const planFinal = planActivo || planGratisDefault;

    // Contar descargas del mes
    const descargasMes = await Descarga.count({
      where: {
        usuario_id: userId,
        mes_descarga: mesActual
      }
    });

    // Contar sesiones activas (solo las recientes, < 3 minutos)
    const timeoutDate = new Date(Date.now() - 3 * 60 * 1000);
    const sesionesActivas = await Sesion.count({
      where: {
        usuario_id: userId,
        activa: true,
        ultimo_acceso: { [Op.gte]: timeoutDate }
      }
    });

    const maxDescargas = planFinal?.max_descargas ?? 0;
    const maxDispositivos = planFinal?.max_dispositivos ?? 1;
    const maxVisualizaciones = planFinal?.max_visualizaciones ?? 10;

    // Calcular días restantes de suscripción
    let diasRestantes = 0;
    if (suscripcionActiva) {
      const fechaFin = new Date((suscripcionActiva as any).fecha_fin);
      diasRestantes = Math.ceil((fechaFin.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    }

    // LÓGICA CLAVE:
    // - hasActiveSubscription: true si tiene suscripción activa (cualquier plan)
    // - es_plan_pago: true si el plan tiene precio > 0
    // - Un usuario con plan de pago activo puede ver TODO el contenido premium
    // Convertir precio a número para asegurar comparación correcta (Sequelize puede devolver DECIMAL como string)
    const precioNumerico = parseFloat(planFinal?.precio) || 0;
    const esPlanPago = precioNumerico > 0;
    const tieneSuscripcionActiva = !!suscripcionActiva;
    
    console.log(`[/mi-plan] Usuario ${userId}: Plan=${planFinal?.nombre}, Precio=${planFinal?.precio}, PrecioNumerico=${precioNumerico}, EsPlanPago=${esPlanPago}, TieneSuscripcion=${tieneSuscripcionActiva}`);
    
    res.json({
      success: true,
      data: {
        // hasActiveSubscription indica si tiene suscripción activa
        hasActiveSubscription: tieneSuscripcionActiva,
        plan: {
          id: planFinal?.id || 0,
          nombre: planFinal?.nombre || 'Gratis',
          nivel: planFinal?.nivel || 0,
          contenido_premium: planFinal?.contenido_premium || false,
          // es_plan_pago es la clave para determinar acceso a contenido premium
          es_plan_pago: esPlanPago,
          calidad_max: planFinal?.calidad_max || 'SD',
          max_descargas: maxDescargas,
          max_dispositivos: maxDispositivos,
          max_visualizaciones: maxVisualizaciones
        },
        suscripcion: suscripcionActiva ? {
          id: suscripcionActiva.id,
          fecha_inicio: (suscripcionActiva as any).fecha_inicio,
          fecha_fin: (suscripcionActiva as any).fecha_fin,
          dias_restantes: diasRestantes
        } : null,
        // Info adicional para el frontend
        descargas: {
          usadas: descargasMes,
          max: maxDescargas === -1 ? 'Ilimitadas' : maxDescargas,
          restantes: maxDescargas === -1 ? 'Ilimitadas' : Math.max(0, maxDescargas - descargasMes),
          puedeDescargar: maxDescargas === -1 || descargasMes < maxDescargas
        },
        dispositivos: {
          activos: sesionesActivas,
          max: maxDispositivos,
          disponibles: Math.max(0, maxDispositivos - sesionesActivas)
        }
      }
    });
  } catch (error: any) {
    console.error('Error obteniendo plan del usuario:', error);
    res.status(500).json({ success: false, message: 'Error al obtener información del plan' });
  }
});

// Endpoint para obtener estadísticas de consumo del usuario actual
router.get('/mi-consumo', ...requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.id;
    
    // Obtener estadísticas de uso usando el servicio
    const stats = await PlanAccessService.getUsageStats(userId);
    
    res.json({
      success: true,
      data: stats
    });
  } catch (error: any) {
    console.error('Error obteniendo estadísticas de consumo:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error al obtener estadísticas de consumo' 
    });
  }
});

export default router;