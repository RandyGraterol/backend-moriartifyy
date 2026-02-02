/**
 * Session Cleanup Service
 * Servicio que limpia sesiones inactivas automáticamente cada 5 minutos
 */

import { Op } from 'sequelize';
import { Sesion } from '../models/sesion.model.js';

// Timeout de inactividad en minutos (debe coincidir con el frontend)
const SESSION_TIMEOUT_MINUTES = 5;

// Intervalo de limpieza en milisegundos (cada 5 minutos para reducir carga)
const CLEANUP_INTERVAL_MS = 300000;

// Máximo de reintentos en caso de bloqueo de DB
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

/**
 * Función helper para esperar
 */
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Clase que maneja la limpieza automática de sesiones inactivas
 */
export class SessionCleanupService {
  private static cleanupInterval: NodeJS.Timeout | null = null;
  private static isRunning = false;

  /**
   * Marca como inactivas las sesiones que no han tenido actividad en los últimos X minutos
   */
  static async cleanupInactiveSessions(): Promise<number> {
    // Evitar ejecuciones concurrentes
    if (this.isRunning) {
      return 0;
    }
    
    this.isRunning = true;
    
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const timeoutDate = new Date(Date.now() - SESSION_TIMEOUT_MINUTES * 60 * 1000);
        
        // Marcar sesiones inactivas
        const [affectedCount] = await Sesion.update(
          { activa: false },
          {
            where: {
              activa: true,
              ultimo_acceso: {
                [Op.lt]: timeoutDate
              }
            }
          }
        );

        if (affectedCount > 0) {
          console.log(`[SessionCleanup] ${affectedCount} sesiones cerradas por inactividad (>${SESSION_TIMEOUT_MINUTES} min)`);
        }

        this.isRunning = false;
        return affectedCount;
      } catch (error: any) {
        // Si es error de bloqueo de SQLite, reintentar
        if (error?.original?.code === 'SQLITE_BUSY' && attempt < MAX_RETRIES) {
          console.log(`[SessionCleanup] DB bloqueada, reintentando (${attempt}/${MAX_RETRIES})...`);
          await sleep(RETRY_DELAY_MS * attempt);
          continue;
        }
        
        // Solo loguear si no es un error de bloqueo esperado
        if (error?.original?.code !== 'SQLITE_BUSY') {
          console.error('[SessionCleanup] Error limpiando sesiones:', error);
        }
        
        this.isRunning = false;
        return 0;
      }
    }
    
    this.isRunning = false;
    return 0;
  }

  /**
   * Inicia el job de limpieza periódica de sesiones
   */
  static startCleanupJob(): void {
    if (this.cleanupInterval) {
      console.log('[SessionCleanup] El job ya está corriendo');
      return;
    }

    console.log(`[SessionCleanup] Iniciando job (timeout: ${SESSION_TIMEOUT_MINUTES} min, check cada: ${CLEANUP_INTERVAL_MS / 1000}s)`);
    
    // Ejecutar limpieza después de un delay inicial para no interferir con el arranque
    setTimeout(() => {
      this.cleanupInactiveSessions();
    }, 10000);
    
    // Programar limpieza periódica
    this.cleanupInterval = setInterval(() => {
      this.cleanupInactiveSessions();
    }, CLEANUP_INTERVAL_MS);
  }

  /**
   * Detiene el job de limpieza periódica
   */
  static stopCleanupJob(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
      console.log('[SessionCleanup] Job de limpieza detenido');
    }
  }

  /**
   * Cierra una sesión específica por usuario y token
   */
  static async closeSession(userId: number, token: string): Promise<boolean> {
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const [affectedCount] = await Sesion.update(
          { activa: false },
          {
            where: {
              usuario_id: userId,
              token: token,
              activa: true
            }
          }
        );
        return affectedCount > 0;
      } catch (error: any) {
        if (error?.original?.code === 'SQLITE_BUSY' && attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS * attempt);
          continue;
        }
        console.error('[SessionCleanup] Error cerrando sesión:', error);
        return false;
      }
    }
    return false;
  }

  /**
   * Cierra todas las sesiones de un usuario
   */
  static async closeAllUserSessions(userId: number): Promise<number> {
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const [affectedCount] = await Sesion.update(
          { activa: false },
          {
            where: {
              usuario_id: userId,
              activa: true
            }
          }
        );
        if (affectedCount > 0) {
          console.log(`[SessionCleanup] ${affectedCount} sesiones cerradas para usuario ${userId}`);
        }
        return affectedCount;
      } catch (error: any) {
        if (error?.original?.code === 'SQLITE_BUSY' && attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS * attempt);
          continue;
        }
        console.error('[SessionCleanup] Error cerrando sesiones de usuario:', error);
        return 0;
      }
    }
    return 0;
  }

  /**
   * Obtiene estadísticas de sesiones activas
   */
  static async getSessionStats(): Promise<{ active: number; total: number }> {
    try {
      const active = await Sesion.count({ where: { activa: true } });
      const total = await Sesion.count();
      return { active, total };
    } catch (error) {
      console.error('[SessionCleanup] Error obteniendo stats:', error);
      return { active: 0, total: 0 };
    }
  }
}
