import { Response } from 'express';
import { AuthRequest } from '@middlewares/auth.js';
import { Sesion } from '@models/index.js';

// Timeout de inactividad en minutos
const SESSION_TIMEOUT_MINUTES = 3;

export class HeartbeatController {
  /**
   * POST /api/heartbeat
   * Recibe señal de actividad del cliente y actualiza ultimo_acceso
   */
  static async heartbeat(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      const token = req.headers.authorization?.split(' ')[1];

      if (!userId || !token) {
        return res.status(401).json({
          success: false,
          message: 'Token no proporcionado o inválido'
        });
      }

      // Buscar la sesión activa con este token
      const sesion = await Sesion.findOne({
        where: {
          usuario_id: userId,
          token: token,
          activa: true
        }
      });

      if (!sesion) {
        return res.status(401).json({
          success: false,
          message: 'Sesión no encontrada o inactiva'
        });
      }

      // Actualizar ultimo_acceso
      await sesion.update({ ultimo_acceso: new Date() });

      // Calcular tiempo restante antes del timeout
      const timeoutMs = SESSION_TIMEOUT_MINUTES * 60 * 1000;
      const timeRemaining = Math.floor(timeoutMs / 1000); // En segundos

      res.json({
        success: true,
        message: 'Heartbeat recibido',
        timeRemaining,
        sessionId: sesion.id
      });
    } catch (error) {
      console.error('[HeartbeatController] Error en heartbeat:', error);
      res.status(500).json({
        success: false,
        message: 'Error al procesar heartbeat'
      });
    }
  }
}
