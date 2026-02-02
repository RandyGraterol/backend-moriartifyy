import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth.js';
import { PlanAccessService } from '../services/planAccess.service.js';
import { Capitulo } from '../models/capitulos.model.js';

/**
 * Middleware to enforce premium content access restrictions
 * 
 * Rules:
 * 1. User must be authenticated (checked by requireAuth middleware)
 * 2. If chapter.es_premium === false, allow access to all users
 * 3. If chapter.es_premium === true, user must have active paid subscription
 * 
 * Free users (es_plan_pago = false) are blocked from premium chapters with 403 and upgrade message
 * Premium users (es_plan_pago = true) can access all chapters
 */
export const checkChapterAccess = async (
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

    // Extract chapter ID from request params
    const chapterId = parseInt(req.params.id, 10);

    if (isNaN(chapterId)) {
      res.status(400).json({
        success: false,
        message: 'ID de capítulo inválido.',
        code: 'INVALID_CHAPTER_ID'
      });
      return;
    }

    // Query chapter from database
    const chapter = await Capitulo.findByPk(chapterId);

    if (!chapter) {
      res.status(404).json({
        success: false,
        message: 'Capítulo no encontrado.',
        code: 'CHAPTER_NOT_FOUND'
      });
      return;
    }

    // If chapter is not premium, allow access to all users
    if (!chapter.es_premium) {
      next();
      return;
    }

    // Chapter is premium - check if user has paid subscription
    const canAccessPremium = await PlanAccessService.canAccessPremium(userId);

    if (!canAccessPremium) {
      // Free user trying to access premium content - block with upgrade prompt
      const planAccess = await PlanAccessService.getUserPlanAccess(userId);
      
      res.status(403).json({
        success: false,
        message: 'Este capítulo es contenido premium. Actualiza tu plan para acceder.',
        code: 'PREMIUM_CONTENT_ACCESS_DENIED',
        details: {
          chapter_id: chapterId,
          chapter_title: chapter.titulo,
          is_premium: true,
          current_plan: planAccess.plan?.nombre || 'Gratis',
          upgrade_required: true,
          upgrade_url: '/planes'
        }
      });
      return;
    }

    // Premium user - allow access
    next();
  } catch (error) {
    console.error('[ContentAccessMiddleware] Error checking chapter access:', error);
    res.status(500).json({
      success: false,
      message: 'Error al verificar permisos de acceso.',
      code: 'INTERNAL_ERROR'
    });
  }
};
