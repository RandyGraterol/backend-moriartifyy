import { Response } from 'express';
import { AuthRequest } from '@middlewares/auth.js';
import { PlanAccessService } from '@services/planAccess.service.js';
import { Visualizacion } from '@models/index.js';
import { Op } from 'sequelize';

/**
 * Controlador para gestión de visualizaciones de contenido
 */
export class VisualizacionesController {
  /**
   * POST /visualizaciones – Registrar nueva visualización
   */
  static registerVisualization = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Usuario no autenticado',
          code: 'NOT_AUTHENTICATED'
        });
      }

      const { contenido_id, tipo_contenido, duracion_vista } = req.body;

      // Validar campos requeridos
      if (!contenido_id || !tipo_contenido) {
        return res.status(400).json({
          success: false,
          error: 'Campos requeridos: contenido_id, tipo_contenido',
          code: 'MISSING_FIELDS'
        });
      }

      // Validar tipo de contenido
      if (!['pelicula', 'serie', 'capitulo'].includes(tipo_contenido)) {
        return res.status(400).json({
          success: false,
          error: 'tipo_contenido debe ser: pelicula, serie o capitulo',
          code: 'INVALID_CONTENT_TYPE'
        });
      }

      // Verificar si el usuario puede ver contenido (límite de visualizaciones)
      const canWatch = await PlanAccessService.canWatch(req.user.id);
      
      if (!canWatch.allowed) {
        return res.status(403).json({
          success: false,
          error: canWatch.reason,
          code: 'VISUALIZATION_LIMIT_REACHED',
          current: canWatch.current,
          max: canWatch.max
        });
      }

      // Registrar la visualización
      const success = await PlanAccessService.registerVisualization(
        req.user.id,
        contenido_id,
        tipo_contenido,
        duracion_vista || 0
      );

      if (!success) {
        return res.status(500).json({
          success: false,
          error: 'Error al registrar visualización',
          code: 'REGISTRATION_FAILED'
        });
      }

      res.status(201).json({
        success: true,
        message: 'Visualización registrada exitosamente',
        data: {
          visualizaciones_restantes: canWatch.max === 0 
            ? 'ilimitadas' 
            : (canWatch.max! - (canWatch.current! + 1))
        }
      });
    } catch (err) {
      console.error('[VisualizacionesController] registerVisualization', err);
      res.status(500).json({ success: false, error: 'Error al registrar visualización' });
    }
  };

  /**
   * GET /mis-visualizaciones – Obtener historial de visualizaciones del usuario
   */
  static getMyVisualizations = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Usuario no autenticado',
          code: 'NOT_AUTHENTICATED'
        });
      }

      const { limit = 20, offset = 0, mes } = req.query;

      // Construir filtro de fecha
      let whereClause: any = { usuario_id: req.user.id };
      
      if (mes) {
        // Filtrar por mes específico (formato: YYYY-MM)
        const [year, month] = (mes as string).split('-').map(Number);
        const startOfMonth = new Date(year, month - 1, 1);
        const endOfMonth = new Date(year, month, 0, 23, 59, 59);
        whereClause.fecha_visualizacion = {
          [Op.between]: [startOfMonth, endOfMonth]
        };
      }

      const visualizaciones = await Visualizacion.findAndCountAll({
        where: whereClause,
        order: [['fecha_visualizacion', 'DESC']],
        limit: Number(limit),
        offset: Number(offset)
      });

      res.json({
        success: true,
        data: {
          visualizaciones: visualizaciones.rows,
          total: visualizaciones.count,
          limit: Number(limit),
          offset: Number(offset)
        }
      });
    } catch (err) {
      console.error('[VisualizacionesController] getMyVisualizations', err);
      res.status(500).json({ success: false, error: 'Error al obtener visualizaciones' });
    }
  };

  /**
   * GET /visualizaciones/verificar – Verificar si el usuario puede ver contenido
   */
  static checkCanWatch = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Usuario no autenticado',
          code: 'NOT_AUTHENTICATED'
        });
      }

      const canWatch = await PlanAccessService.canWatch(req.user.id);

      res.json({
        success: true,
        data: {
          puede_ver: canWatch.allowed,
          razon: canWatch.reason,
          visualizaciones_actuales: canWatch.current,
          visualizaciones_maximas: canWatch.max,
          ilimitado: canWatch.max === 0
        }
      });
    } catch (err) {
      console.error('[VisualizacionesController] checkCanWatch', err);
      res.status(500).json({ success: false, error: 'Error al verificar límite' });
    }
  };
}
