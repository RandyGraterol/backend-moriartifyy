import { Suscripcion, Plan, Sesion, Visualizacion, Descarga, Usuario } from '@models/index.js';
import { Op } from 'sequelize';

/**
 * Tipos de calidad de video disponibles
 */
export type VideoQuality = 'SD' | 'HD' | 'FHD' | '4K';

/**
 * Jerarquía de calidades para comparación
 */
const QUALITY_HIERARCHY: Record<VideoQuality, number> = {
  'SD': 1,
  'HD': 2,
  'FHD': 3,
  '4K': 4
};

/**
 * Información del plan activo del usuario
 */
export interface PlanAccessResult {
  hasActiveSubscription: boolean;
  plan: {
    id: number;
    nombre: string;
    nivel: number;
    contenido_premium: boolean;
    es_plan_pago: boolean; // Indica si es un plan de pago (precio > 0)
    calidad_max: VideoQuality;
    max_descargas: number;
    max_dispositivos: number;
    max_visualizaciones: number;
  } | null;
  suscripcion: {
    id: number;
    fecha_inicio: Date;
    fecha_fin: Date;
    dias_restantes: number;
  } | null;
}

/**
 * Información de dispositivo para registro de sesión
 */
export interface DeviceInfo {
  device_id?: string;
  device_name: string;
  device_type?: 'web' | 'mobile' | 'tv' | 'desktop';
  ip_address?: string;
  user_agent?: string;
  token: string;
}

/**
 * Resultado de verificación de dispositivos
 */
export interface DeviceLimitResult {
  allowed: boolean;
  current: number;
  max: number;
}

/**
 * Plan por defecto para usuarios sin suscripción (Gratis)
 */
const DEFAULT_FREE_PLAN = {
  id: 0,
  nombre: 'Gratis',
  nivel: 0,
  contenido_premium: false, // Solo plan gratis no tiene acceso a contenido premium
  es_plan_pago: false, // Indica si es un plan de pago
  calidad_max: 'SD' as VideoQuality,
  max_descargas: 0,
  max_dispositivos: 1,
  max_visualizaciones: 10 // Límite de 10 visualizaciones para plan gratis
};

/**
 * Estadísticas de uso del usuario
 */
export interface UsageStats {
  sesiones: { actual: number; maximo: number; disponible: number };
  visualizaciones: { actual: number; maximo: number; disponible: number; periodo: string };
  descargas: { actual: number; maximo: number; disponible: number };
}

/**
 * Resultado de verificación de visualización
 */
export interface WatchResult {
  allowed: boolean;
  reason?: string;
  current?: number;
  max?: number;
}


// Timeout de inactividad en minutos
const SESSION_TIMEOUT_MINUTES = 3;

/**
 * Servicio centralizado para lógica de acceso por plan de suscripción
 */
export class PlanAccessService {
  
  /**
   * Obtiene información completa del plan activo del usuario
   * @param userId - ID del usuario
   * @returns Información del plan y suscripción activa
   */
  static async getUserPlanAccess(userId: number): Promise<PlanAccessResult> {
    try {
      // Buscar suscripción activa con plan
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

      // Si no hay suscripción activa, retornar plan gratuito
      if (!suscripcionActiva) {
        return {
          hasActiveSubscription: false,
          plan: DEFAULT_FREE_PLAN,
          suscripcion: null
        };
      }

      const plan = (suscripcionActiva as any).planDeSuscripcion;
      const fechaFin = new Date((suscripcionActiva as any).fecha_fin);
      const diasRestantes = Math.ceil(
        (fechaFin.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      );

      // Convertir precio a número para asegurar comparación correcta
      // (Sequelize puede devolver DECIMAL como string)
      const precioNumerico = plan ? parseFloat(plan.precio) || 0 : 0;
      const esPlanPago = precioNumerico > 0;
      
      console.log(`[PlanAccessService] Usuario ${userId}: Plan=${plan?.nombre}, Precio=${plan?.precio}, PrecioNumerico=${precioNumerico}, EsPlanPago=${esPlanPago}`);

      return {
        hasActiveSubscription: true,
        plan: plan ? {
          id: plan.id,
          nombre: plan.nombre,
          nivel: plan.nivel,
          contenido_premium: plan.contenido_premium,
          es_plan_pago: esPlanPago, // Cualquier plan con precio > 0 es plan de pago
          calidad_max: plan.calidad_max,
          max_descargas: plan.max_descargas,
          max_dispositivos: plan.max_dispositivos,
          max_visualizaciones: plan.max_visualizaciones || 0
        } : DEFAULT_FREE_PLAN,
        suscripcion: {
          id: suscripcionActiva.id,
          fecha_inicio: (suscripcionActiva as any).fecha_inicio,
          fecha_fin: fechaFin,
          dias_restantes: diasRestantes
        }
      };
    } catch (error) {
      console.error('[PlanAccessService] Error en getUserPlanAccess:', error);
      // En caso de error, retornar plan gratuito por seguridad
      return {
        hasActiveSubscription: false,
        plan: DEFAULT_FREE_PLAN,
        suscripcion: null
      };
    }
  }

  /**
   * Verifica si el usuario puede acceder a contenido premium
   * NUEVA LÓGICA: Cualquier usuario con plan de pago activo puede ver TODO el contenido
   * Las restricciones son solo por límites de visualizaciones, sesiones y descargas
   * @param userId - ID del usuario
   * @returns true si tiene acceso a contenido premium
   */
  static async canAccessPremium(userId: number): Promise<boolean> {
    const planAccess = await this.getUserPlanAccess(userId);
    // Cualquier usuario con suscripción activa de un plan de pago tiene acceso a todo el contenido
    return planAccess.hasActiveSubscription && (planAccess.plan?.es_plan_pago ?? false);
  }

  /**
   * Obtiene la calidad máxima de video permitida para el usuario
   * @param userId - ID del usuario
   * @returns Calidad máxima permitida (SD, HD, FHD, 4K)
   */
  static async getMaxQuality(userId: number): Promise<VideoQuality> {
    const planAccess = await this.getUserPlanAccess(userId);
    return planAccess.plan?.calidad_max ?? 'SD';
  }

  /**
   * Obtiene la calidad efectiva para reproducción (la menor entre solicitada y permitida)
   * @param userId - ID del usuario
   * @param requestedQuality - Calidad solicitada
   * @returns Calidad efectiva que se puede reproducir
   */
  static async getEffectiveQuality(
    userId: number, 
    requestedQuality: VideoQuality
  ): Promise<VideoQuality> {
    const maxQuality = await this.getMaxQuality(userId);
    const maxLevel = QUALITY_HIERARCHY[maxQuality];
    const requestedLevel = QUALITY_HIERARCHY[requestedQuality];
    
    // Retornar la menor de las dos
    if (requestedLevel <= maxLevel) {
      return requestedQuality;
    }
    return maxQuality;
  }

  /**
   * Verifica si el usuario puede añadir un nuevo dispositivo
   * Los administradores tienen sesiones ilimitadas
   * Solo cuenta sesiones con ultimo_acceso < 3 minutos (sesiones activas recientes)
   * @param userId - ID del usuario
   * @returns Resultado con estado y conteos
   */
  static async canAddDevice(userId: number): Promise<DeviceLimitResult> {
    // Calcular fecha límite para sesiones activas (3 minutos atrás)
    const timeoutDate = new Date(Date.now() - SESSION_TIMEOUT_MINUTES * 60 * 1000);

    // Verificar si el usuario es administrador
    const usuario = await Usuario.findByPk(userId);
    if (usuario && usuario.tipo_user === 'admin') {
      // Admins tienen sesiones ilimitadas, pero contamos las recientes
      const sesionesActivas = await Sesion.count({
        where: { 
          usuario_id: userId, 
          activa: true,
          ultimo_acceso: { [Op.gte]: timeoutDate }
        }
      });
      return {
        allowed: true,
        current: sesionesActivas,
        max: -1 // -1 indica ilimitado
      };
    }

    const planAccess = await this.getUserPlanAccess(userId);
    const maxDispositivos = planAccess.plan?.max_dispositivos ?? 1;

    // Contar solo sesiones activas con ultimo_acceso reciente (< 3 minutos)
    const sesionesActivas = await Sesion.count({
      where: {
        usuario_id: userId,
        activa: true,
        ultimo_acceso: { [Op.gte]: timeoutDate }
      }
    });

    return {
      allowed: sesionesActivas < maxDispositivos,
      current: sesionesActivas,
      max: maxDispositivos
    };
  }


  /**
   * Registra un nuevo dispositivo/sesión para el usuario
   * @param userId - ID del usuario
   * @param deviceInfo - Información del dispositivo
   * @returns Sesión creada o null si no se pudo crear
   */
  static async registerDevice(userId: number, deviceInfo: DeviceInfo): Promise<any | null> {
    try {
      // Verificar límite de dispositivos
      const deviceLimit = await this.canAddDevice(userId);
      if (!deviceLimit.allowed) {
        return null;
      }

      // Crear nueva sesión
      const sesion = await Sesion.create({
        usuario_id: userId,
        token: deviceInfo.token,
        dispositivo: deviceInfo.device_name,
        ip: deviceInfo.ip_address || '',
        user_agent: deviceInfo.user_agent || '',
        activa: true,
        ultimo_acceso: new Date()
      });

      return sesion;
    } catch (error) {
      console.error('[PlanAccessService] Error en registerDevice:', error);
      return null;
    }
  }

  /**
   * Cierra una sesión de dispositivo
   * @param sessionId - ID de la sesión a cerrar
   * @param userId - ID del usuario (para verificar propiedad)
   * @returns true si se cerró exitosamente
   */
  static async closeDeviceSession(sessionId: number, userId: number): Promise<boolean> {
    try {
      const sesion = await Sesion.findOne({
        where: {
          id: sessionId,
          usuario_id: userId
        }
      });

      if (!sesion) {
        return false;
      }

      await sesion.update({ activa: false });
      return true;
    } catch (error) {
      console.error('[PlanAccessService] Error en closeDeviceSession:', error);
      return false;
    }
  }

  /**
   * Obtiene lista de dispositivos activos del usuario
   * @param userId - ID del usuario
   * @returns Lista de sesiones activas
   */
  static async getUserDevices(userId: number): Promise<any[]> {
    try {
      const sesiones = await Sesion.findAll({
        where: {
          usuario_id: userId,
          activa: true
        },
        order: [['ultimo_acceso', 'DESC']]
      });

      return sesiones.map((s: any) => ({
        id: s.id,
        dispositivo: s.dispositivo,
        ip: s.ip,
        user_agent: s.user_agent,
        ultimo_acceso: s.ultimo_acceso,
        createdAt: s.createdAt
      }));
    } catch (error) {
      console.error('[PlanAccessService] Error en getUserDevices:', error);
      return [];
    }
  }

  /**
   * Actualiza el último acceso de una sesión
   * @param sessionId - ID de la sesión
   */
  static async updateLastAccess(sessionId: number): Promise<void> {
    try {
      await Sesion.update(
        { ultimo_acceso: new Date() },
        { where: { id: sessionId } }
      );
    } catch (error) {
      console.error('[PlanAccessService] Error en updateLastAccess:', error);
    }
  }

  /**
   * Cierra todas las sesiones de un usuario (logout global)
   * @param userId - ID del usuario
   * @returns Número de sesiones cerradas
   */
  static async closeAllUserSessions(userId: number): Promise<number> {
    try {
      const [affectedCount] = await Sesion.update(
        { activa: false },
        { where: { usuario_id: userId, activa: true } }
      );
      return affectedCount;
    } catch (error) {
      console.error('[PlanAccessService] Error en closeAllUserSessions:', error);
      return 0;
    }
  }

  /**
   * Verifica y actualiza suscripciones expiradas
   * @param userId - ID del usuario (opcional, si no se proporciona verifica todas)
   * @returns Número de suscripciones actualizadas
   */
  static async checkAndUpdateExpiredSubscriptions(userId?: number): Promise<number> {
    try {
      const whereClause: any = {
        status: true,
        fecha_fin: { [Op.lt]: new Date() }
      };

      if (userId) {
        whereClause.usuario_id = userId;
      }

      const [affectedCount] = await Suscripcion.update(
        { status: false },
        { where: whereClause }
      );

      return affectedCount;
    } catch (error) {
      console.error('[PlanAccessService] Error en checkAndUpdateExpiredSubscriptions:', error);
      return 0;
    }
  }

  // ============================================
  // NUEVOS MÉTODOS PARA CONTROL DE VISUALIZACIONES
  // ============================================

  /**
   * Obtiene el conteo de visualizaciones del mes actual
   * @param userId - ID del usuario
   * @returns Número de visualizaciones en el mes actual
   */
  static async getMonthlyVisualizationCount(userId: number): Promise<number> {
    try {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

      const count = await Visualizacion.count({
        where: {
          usuario_id: userId,
          fecha_visualizacion: {
            [Op.between]: [startOfMonth, endOfMonth]
          }
        }
      });

      return count;
    } catch (error) {
      console.error('[PlanAccessService] Error en getMonthlyVisualizationCount:', error);
      return 0;
    }
  }

  /**
   * Verifica si el usuario puede ver contenido (límite de visualizaciones)
   * @param userId - ID del usuario
   * @returns Resultado con estado y razón si está bloqueado
   */
  static async canWatch(userId: number): Promise<WatchResult> {
    try {
      const planAccess = await this.getUserPlanAccess(userId);
      const maxVisualizaciones = planAccess.plan?.max_visualizaciones ?? 10;

      // Si el límite es 0, significa ilimitado
      if (maxVisualizaciones === 0) {
        return { allowed: true };
      }

      const currentCount = await this.getMonthlyVisualizationCount(userId);

      if (currentCount >= maxVisualizaciones) {
        return {
          allowed: false,
          reason: `Has alcanzado tu límite de ${maxVisualizaciones} visualizaciones este mes`,
          current: currentCount,
          max: maxVisualizaciones
        };
      }

      return {
        allowed: true,
        current: currentCount,
        max: maxVisualizaciones
      };
    } catch (error) {
      console.error('[PlanAccessService] Error en canWatch:', error);
      // En caso de error, permitir por defecto
      return { allowed: true };
    }
  }

  /**
   * Registra una nueva visualización de contenido
   * @param userId - ID del usuario
   * @param contentId - ID del contenido
   * @param tipoContenido - Tipo de contenido (pelicula, serie, capitulo)
   * @param duracionVista - Duración vista en segundos (opcional)
   * @returns true si se registró exitosamente
   */
  static async registerVisualization(
    userId: number,
    contentId: number,
    tipoContenido: 'pelicula' | 'serie' | 'capitulo',
    duracionVista?: number
  ): Promise<boolean> {
    try {
      await Visualizacion.create({
        usuario_id: userId,
        contenido_id: contentId,
        tipo_contenido: tipoContenido,
        fecha_visualizacion: new Date(),
        duracion_vista: duracionVista || 0,
        completada: false
      });

      return true;
    } catch (error) {
      console.error('[PlanAccessService] Error en registerVisualization:', error);
      return false;
    }
  }

  /**
   * Obtiene estadísticas completas de uso del usuario
   * Los administradores tienen sesiones ilimitadas
   * Solo cuenta sesiones con ultimo_acceso < 3 minutos
   * @param userId - ID del usuario
   * @returns Estadísticas de sesiones, visualizaciones y descargas
   */
  static async getUsageStats(userId: number): Promise<UsageStats> {
    try {
      // Calcular fecha límite para sesiones activas (3 minutos atrás)
      const timeoutDate = new Date(Date.now() - SESSION_TIMEOUT_MINUTES * 60 * 1000);

      // Verificar si el usuario es administrador
      const usuario = await Usuario.findByPk(userId);
      const isAdmin = usuario && usuario.tipo_user === 'admin';

      const planAccess = await this.getUserPlanAccess(userId);
      const plan = planAccess.plan || DEFAULT_FREE_PLAN;

      // Sesiones activas (solo las recientes, con ultimo_acceso < 3 minutos)
      const sesionesActivas = await Sesion.count({
        where: { 
          usuario_id: userId, 
          activa: true,
          ultimo_acceso: { [Op.gte]: timeoutDate }
        }
      });

      // Visualizaciones del mes
      const visualizacionesMes = await this.getMonthlyVisualizationCount(userId);

      // Descargas del mes actual
      const now = new Date();
      const mesActual = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const descargasMes = await Descarga.count({
        where: { usuario_id: userId, mes_descarga: mesActual }
      });

      // Calcular período actual para mostrar
      const periodoDisplay = now.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });

      // Para admins, sesiones son ilimitadas
      const maxSesiones = isAdmin ? -1 : plan.max_dispositivos;

      return {
        sesiones: {
          actual: sesionesActivas,
          maximo: maxSesiones,
          disponible: isAdmin ? -1 : Math.max(0, plan.max_dispositivos - sesionesActivas)
        },
        visualizaciones: {
          actual: visualizacionesMes,
          maximo: plan.max_visualizaciones,
          disponible: plan.max_visualizaciones === 0 
            ? -1 // -1 indica ilimitado
            : Math.max(0, plan.max_visualizaciones - visualizacionesMes),
          periodo: periodoDisplay
        },
        descargas: {
          actual: descargasMes,
          maximo: plan.max_descargas,
          disponible: plan.max_descargas === -1 
            ? -1 // -1 indica ilimitado
            : plan.max_descargas === 0
              ? 0
              : Math.max(0, plan.max_descargas - descargasMes)
        }
      };
    } catch (error) {
      console.error('[PlanAccessService] Error en getUsageStats:', error);
      return {
        sesiones: { actual: 0, maximo: 1, disponible: 1 },
        visualizaciones: { actual: 0, maximo: 10, disponible: 10, periodo: '' },
        descargas: { actual: 0, maximo: 0, disponible: 0 }
      };
    }
  }

  /**
   * Verifica si el usuario puede descargar contenido
   * @param userId - ID del usuario
   * @returns Resultado con estado y conteos
   */
  static async canDownload(userId: number): Promise<DeviceLimitResult> {
    try {
      const planAccess = await this.getUserPlanAccess(userId);
      const maxDescargas = planAccess.plan?.max_descargas ?? 0;

      // Si el límite es 0, no puede descargar
      if (maxDescargas === 0) {
        return { allowed: false, current: 0, max: 0 };
      }

      // Si el límite es -1, es ilimitado
      if (maxDescargas === -1) {
        return { allowed: true, current: 0, max: -1 };
      }

      // Contar descargas del mes actual
      const now = new Date();
      const mesActual = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const descargasMes = await Descarga.count({
        where: { usuario_id: userId, mes_descarga: mesActual }
      });

      return {
        allowed: descargasMes < maxDescargas,
        current: descargasMes,
        max: maxDescargas
      };
    } catch (error) {
      console.error('[PlanAccessService] Error en canDownload:', error);
      return { allowed: false, current: 0, max: 0 };
    }
  }
}
