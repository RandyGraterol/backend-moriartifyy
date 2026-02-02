import { Response } from 'express';
import { AuthRequest } from '@middlewares/auth.js';
import { PlanAccessService } from '@services/planAccess.service.js';

/**
 * Controlador para gestión de dispositivos/sesiones del usuario
 */
export class DispositivosController {
  /**
   * GET /mis-dispositivos – Listar dispositivos activos del usuario
   */
  static getMyDevices = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Usuario no autenticado',
          code: 'NOT_AUTHENTICATED'
        });
      }

      const devices = await PlanAccessService.getUserDevices(req.user.id);
      const deviceLimit = await PlanAccessService.canAddDevice(req.user.id);

      res.json({
        success: true,
        data: {
          dispositivos: devices,
          limite: {
            actual: deviceLimit.current,
            maximo: deviceLimit.max,
            puede_agregar: deviceLimit.allowed
          }
        }
      });
    } catch (err) {
      console.error('[DispositivosController] getMyDevices', err);
      res.status(500).json({ success: false, error: 'Error al obtener dispositivos' });
    }
  };

  /**
   * DELETE /mis-dispositivos/:sessionId – Cerrar sesión remota
   */
  static closeRemoteSession = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Usuario no autenticado',
          code: 'NOT_AUTHENTICATED'
        });
      }

      const { sessionId } = req.params;
      const sessionIdNum = parseInt(sessionId, 10);

      if (isNaN(sessionIdNum)) {
        return res.status(400).json({
          success: false,
          error: 'ID de sesión inválido',
          code: 'INVALID_SESSION_ID'
        });
      }

      const closed = await PlanAccessService.closeDeviceSession(sessionIdNum, req.user.id);

      if (!closed) {
        return res.status(404).json({
          success: false,
          error: 'Sesión no encontrada o no pertenece al usuario',
          code: 'SESSION_NOT_FOUND'
        });
      }

      res.json({
        success: true,
        message: 'Sesión cerrada exitosamente',
        closedSessionId: sessionIdNum
      });
    } catch (err) {
      console.error('[DispositivosController] closeRemoteSession', err);
      res.status(500).json({ success: false, error: 'Error al cerrar sesión' });
    }
  };

  /**
   * DELETE /mis-dispositivos – Cerrar todas las sesiones excepto la actual
   */
  static closeAllOtherSessions = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Usuario no autenticado',
          code: 'NOT_AUTHENTICATED'
        });
      }

      const closedCount = await PlanAccessService.closeAllUserSessions(req.user.id);

      res.json({
        success: true,
        message: `Se cerraron ${closedCount} sesiones`,
        closedCount
      });
    } catch (err) {
      console.error('[DispositivosController] closeAllOtherSessions', err);
      res.status(500).json({ success: false, error: 'Error al cerrar sesiones' });
    }
  };

  /**
   * GET /mi-consumo – Obtener estadísticas de uso del usuario
   */
  static getMyUsageStats = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Usuario no autenticado',
          code: 'NOT_AUTHENTICATED'
        });
      }

      const stats = await PlanAccessService.getUsageStats(req.user.id);
      const planAccess = await PlanAccessService.getUserPlanAccess(req.user.id);

      res.json({
        success: true,
        data: {
          plan: planAccess.plan,
          suscripcion: planAccess.suscripcion,
          consumo: {
            sesiones: {
              ...stats.sesiones,
              ilimitado: false
            },
            visualizaciones: {
              ...stats.visualizaciones,
              ilimitado: stats.visualizaciones.maximo === 0
            },
            descargas: {
              ...stats.descargas,
              ilimitado: stats.descargas.maximo === 0
            }
          }
        }
      });
    } catch (err) {
      console.error('[DispositivosController] getMyUsageStats', err);
      res.status(500).json({ success: false, error: 'Error al obtener estadísticas de consumo' });
    }
  };
}
