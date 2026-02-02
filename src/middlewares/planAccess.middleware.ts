import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth.js';
import { PlanAccessService, PlanAccessResult, VideoQuality } from '@services/planAccess.service.js';
import { Suscripcion } from '@models/index.js';
import jwt from 'jsonwebtoken';

/**
 * Extended AuthRequest with plan access information
 */
export interface PlanAuthRequest extends AuthRequest {
  planAccess?: PlanAccessResult;
}

/**
 * Plan gratuito por defecto
 */
const DEFAULT_FREE_PLAN: PlanAccessResult = {
  hasActiveSubscription: false,
  plan: {
    id: 0,
    nombre: 'Gratis',
    nivel: 0,
    contenido_premium: false,
    es_plan_pago: false,
    calidad_max: 'SD',
    max_descargas: 0,
    max_dispositivos: 1,
    max_visualizaciones: 10
  },
  suscripcion: null
};

/**
 * Middleware that attaches plan access information to the request
 * This middleware also extracts user from token if available (optional auth)
 * Can be used standalone or after verifyToken middleware
 */
export const verifyPlanAccess = async (
  req: PlanAuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    console.log('[verifyPlanAccess] Iniciando verificación');
    console.log('[verifyPlanAccess] req.user inicial:', req.user?.id, req.user?.correo);
    
    // Si no hay usuario en req.user, intentar extraer del token (auth opcional)
    if (!req.user) {
      const authHeader = req.headers["authorization"];
      console.log('[verifyPlanAccess] Authorization header presente:', !!authHeader);
      const token = authHeader && authHeader.split(" ")[1];
      
      if (token) {
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET || "secreto_ultra_seguro") as any;
          req.user = {
            id: decoded.id,
            correo: decoded.correo,
            tipo_user: decoded.tipo_user,
            nombre: decoded.nombre,
            apellido: decoded.apellido
          };
          console.log('[verifyPlanAccess] Usuario extraído del token:', req.user.id, req.user.correo);
        } catch (tokenError) {
          // Token inválido, continuar sin usuario (plan gratuito)
          console.log('[verifyPlanAccess] Token inválido, usando plan gratuito');
        }
      }
    }

    // Si aún no hay usuario, asignar plan gratuito
    if (!req.user) {
      console.log('[verifyPlanAccess] Sin usuario, asignando plan gratuito');
      req.planAccess = { ...DEFAULT_FREE_PLAN };
      next();
      return;
    }

    // Obtener información del plan del usuario
    console.log('[verifyPlanAccess] Obteniendo plan para usuario:', req.user.id);
    const planAccess = await PlanAccessService.getUserPlanAccess(req.user.id);
    console.log('[verifyPlanAccess] Plan obtenido:', planAccess.plan?.nombre, 'es_plan_pago:', planAccess.plan?.es_plan_pago);
    
    // Verificar si la suscripción expiró y actualizarla
    if (planAccess.suscripcion && planAccess.suscripcion.dias_restantes < 0) {
      console.log('[verifyPlanAccess] Suscripción expirada, actualizando');
      await PlanAccessService.checkAndUpdateExpiredSubscriptions(req.user.id);
      // Volver a obtener el plan actualizado
      req.planAccess = await PlanAccessService.getUserPlanAccess(req.user.id);
    } else {
      req.planAccess = planAccess;
    }

    console.log('[verifyPlanAccess] Plan final asignado:', req.planAccess.plan?.nombre);
    next();
  } catch (error) {
    console.error('[verifyPlanAccess] Error:', error);
    // En caso de error, asignar plan gratuito por seguridad
    req.planAccess = { ...DEFAULT_FREE_PLAN };
    next();
  }
};


/**
 * Middleware that requires premium access
 * Returns 403 if user doesn't have an active paid subscription
 * NUEVA LÓGICA: Cualquier plan de pago da acceso a todo el contenido
 * Should be used after verifyPlanAccess middleware
 */
export const requirePremiumAccess = (
  req: PlanAuthRequest,
  res: Response,
  next: NextFunction
): void => {
  if (!req.planAccess) {
    res.status(500).json({
      success: false,
      message: 'Error interno: información de plan no disponible',
      code: 'PLAN_INFO_MISSING'
    });
    return;
  }

  // Verificar si tiene suscripción activa de un plan de pago
  const hasPaidSubscription = req.planAccess.hasActiveSubscription && (req.planAccess.plan?.es_plan_pago ?? false);
  
  if (!hasPaidSubscription) {
    res.status(403).json({
      success: false,
      message: 'Se requiere una suscripción de pago para acceder a este contenido',
      code: 'PREMIUM_REQUIRED',
      plan_actual: req.planAccess.plan?.nombre || 'Gratis',
      upgrade_url: '/planes'
    });
    return;
  }

  next();
};

/**
 * Middleware factory that checks if content is premium and user has access
 * NUEVA LÓGICA: Cualquier plan de pago da acceso a todo el contenido
 * @param getContentPremiumStatus - Function to determine if content is premium
 */
export const checkContentAccess = (
  getContentPremiumStatus: (req: PlanAuthRequest) => Promise<boolean>
) => {
  return async (
    req: PlanAuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const isPremium = await getContentPremiumStatus(req);
      
      if (!isPremium) {
        // Contenido gratuito, permitir acceso
        next();
        return;
      }

      // Contenido premium, verificar si tiene plan de pago activo
      const hasPaidSubscription = req.planAccess?.hasActiveSubscription && (req.planAccess?.plan?.es_plan_pago ?? false);
      
      if (!hasPaidSubscription) {
        res.status(403).json({
          success: false,
          message: 'Este contenido requiere una suscripción de pago',
          code: 'PREMIUM_REQUIRED',
          plan_actual: req.planAccess?.plan?.nombre || 'Gratis',
          upgrade_url: '/planes'
        });
        return;
      }

      next();
    } catch (error) {
      console.error('[checkContentAccess] Error:', error);
      res.status(500).json({
        success: false,
        message: 'Error al verificar acceso al contenido',
        code: 'ACCESS_CHECK_ERROR'
      });
    }
  };
};

/**
 * Middleware to check device limit before allowing login
 */
export const checkDeviceLimit = async (
  req: PlanAuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      next();
      return;
    }

    const deviceLimit = await PlanAccessService.canAddDevice(req.user.id);
    
    if (!deviceLimit.allowed) {
      res.status(403).json({
        success: false,
        message: `Has alcanzado el límite de ${deviceLimit.max} dispositivos simultáneos de tu plan`,
        code: 'MAX_DEVICES_REACHED',
        current_devices: deviceLimit.current,
        max_devices: deviceLimit.max
      });
      return;
    }

    next();
  } catch (error) {
    console.error('[checkDeviceLimit] Error:', error);
    // En caso de error, permitir continuar
    next();
  }
};

/**
 * Helper function to add access info to content response
 * NUEVA LÓGICA: Cualquier plan de pago da acceso a todo el contenido
 */
export function addAccessInfoToContent<T extends { es_premium?: boolean }>(
  content: T,
  planAccess: PlanAccessResult | undefined
): T & { acceso: ContentAccessInfo } {
  const isPremium = content.es_premium ?? false;
  // Cualquier usuario con plan de pago activo tiene acceso a todo el contenido
  const hasPaidSubscription = planAccess?.hasActiveSubscription === true && (planAccess?.plan?.es_plan_pago ?? false);
  const hasAccess = !isPremium || hasPaidSubscription;
  
  return {
    ...content,
    acceso: {
      permitido: hasAccess,
      bloqueado: isPremium && !hasAccess,
      razon: isPremium && !hasAccess ? 'PREMIUM_REQUIRED' : undefined,
      plan_requerido: isPremium && !hasAccess ? 'Básico' : undefined,
      calidad_disponible: planAccess?.plan?.calidad_max ?? 'SD'
    }
  };
}

/**
 * Interface for content access information
 */
export interface ContentAccessInfo {
  permitido: boolean;
  bloqueado: boolean;
  razon?: 'PREMIUM_REQUIRED' | 'SUBSCRIPTION_EXPIRED';
  plan_requerido?: string;
  calidad_disponible: VideoQuality;
}

/**
 * Combined middleware array: verifyToken + verifyPlanAccess
 */
import { verifyToken } from './auth.js';
export const withPlanAccess = [verifyToken, verifyPlanAccess];

/**
 * Combined middleware array: verifyToken + verifyPlanAccess + requirePremiumAccess
 */
export const requirePremium = [verifyToken, verifyPlanAccess, requirePremiumAccess];
