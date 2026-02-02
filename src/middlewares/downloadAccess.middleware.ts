import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth.js';
import { PlanAccessService } from '../services/planAccess.service.js';

/**
 * Middleware to enforce download restrictions based on subscription status
 * 
 * Rules:
 * 1. User must be authenticated (checked by requireAuth middleware)
 * 2. User must have an active paid subscription (es_plan_pago = true)
 * 3. User must be within their monthly download limit
 * 
 * Free users (es_plan_pago = false) are blocked with 403 and upgrade message
 * Premium users exceeding limits are blocked with 429 and limit info
 */
export const checkDownloadPermission = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Extract user ID from JWT token (set by requireAuth middleware)
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: 'Usuario no autenticado.',
        code: 'NOT_AUTHENTICATED'
      });
      return;
    }

    // Get user's plan access information
    const planAccess = await PlanAccessService.getUserPlanAccess(userId);

    // Check if user has a paid plan
    const isPaidPlan = planAccess.plan?.es_plan_pago ?? false;

    if (!isPaidPlan) {
      // Free user - block download with upgrade message
      res.status(403).json({
        success: false,
        message: 'Las descargas están disponibles solo para usuarios premium. Actualiza tu plan para descargar contenido.',
        code: 'FREE_USER_DOWNLOAD_BLOCKED',
        details: {
          current_plan: planAccess.plan?.nombre || 'Gratis',
          upgrade_required: true,
          upgrade_url: '/planes'
        }
      });
      return;
    }

    // Premium user - check download limits
    const downloadLimit = await PlanAccessService.canDownload(userId);

    if (!downloadLimit.allowed) {
      // Download limit exceeded
      res.status(429).json({
        success: false,
        message: `Has alcanzado tu límite de ${downloadLimit.max} descargas mensuales. El límite se reinicia el próximo mes.`,
        code: 'DOWNLOAD_LIMIT_EXCEEDED',
        details: {
          current: downloadLimit.current,
          max: downloadLimit.max,
          plan: planAccess.plan?.nombre
        }
      });
      return;
    }

    // All checks passed - allow download
    next();
  } catch (error) {
    console.error('[DownloadMiddleware] Error checking download permission:', error);
    res.status(500).json({
      success: false,
      message: 'Error al verificar permisos de descarga.',
      code: 'INTERNAL_ERROR'
    });
  }
};
