import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

/**
 * Extended Request interface with authenticated user information
 */
export interface AuthRequest extends Request {
  user?: {
    id: number;
    correo: string;
    tipo_user: string;
    nombre: string;
    apellido: string;
  };
}

/**
 * Valid user roles in the system
 * - admin: Full access to all features
 * - operador: Can manage content but not system settings
 * - cliente: Regular user with content consumption access
 */
export type UserRole = 'admin' | 'operador' | 'cliente';

/**
 * Role hierarchy for permission checking
 * Higher index = more permissions
 */
const ROLE_HIERARCHY: Record<UserRole, number> = {
  'cliente': 1,
  'operador': 2,
  'admin': 3
};

/**
 * Middleware to verify JWT token
 * Extracts and validates the Bearer token from Authorization header
 * Attaches decoded user information to req.user
 */
export const verifyToken = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1]; // "Bearer <token>"

  if (!token) {
    return res.status(401).json({ 
      success: false, 
      message: "Acceso denegado. Token no proporcionado.",
      code: 'NO_TOKEN'
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "secreto_ultra_seguro") as any;
    req.user = {
      id: decoded.id,
      correo: decoded.correo,
      tipo_user: decoded.tipo_user,
      nombre: decoded.nombre,
      apellido: decoded.apellido
    };
    next();
  } catch (error) {
    return res.status(403).json({ 
      success: false, 
      message: "Token inválido o expirado.",
      code: 'INVALID_TOKEN'
    });
  }
};

/**
 * Middleware factory to verify specific roles
 * Creates a middleware that checks if user has one of the allowed roles
 * @param allowedRoles - Array of roles that are allowed to access the route
 * @returns Middleware function
 * 
 * @example
 * router.get('/admin', requireRole('admin'), handler);
 * router.post('/content', requireRole('admin', 'operador'), handler);
 */
export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ 
        success: false, 
        message: "Usuario no autenticado.",
        code: 'NOT_AUTHENTICATED'
      });
    }

    const userRole = req.user.tipo_user as UserRole;
    
    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({ 
        success: false, 
        message: `Acceso denegado. Se requiere uno de los siguientes roles: ${allowedRoles.join(', ')}.`,
        code: 'INSUFFICIENT_PERMISSIONS',
        requiredRoles: allowedRoles,
        currentRole: userRole
      });
    }

    next();
  };
};

/**
 * Middleware to verify admin role
 * Only allows access to users with 'admin' role
 */
export const verifyAdmin = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ 
      success: false, 
      message: "Usuario no autenticado.",
      code: 'NOT_AUTHENTICATED'
    });
  }

  if (req.user.tipo_user !== 'admin') {
    return res.status(403).json({ 
      success: false, 
      message: "Acceso denegado. Se requieren permisos de administrador.",
      code: 'ADMIN_REQUIRED',
      currentRole: req.user.tipo_user
    });
  }

  next();
};

/**
 * Middleware to verify operator or admin role
 * Allows access to users with 'operador' or 'admin' role
 */
export const verifyOperator = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ 
      success: false, 
      message: "Usuario no autenticado.",
      code: 'NOT_AUTHENTICATED'
    });
  }

  if (req.user.tipo_user !== 'operador' && req.user.tipo_user !== 'admin') {
    return res.status(403).json({ 
      success: false, 
      message: "Acceso denegado. Se requieren permisos de operador o administrador.",
      code: 'OPERATOR_REQUIRED',
      currentRole: req.user.tipo_user
    });
  }

  next();
};

/**
 * Middleware to verify authenticated user
 * Allows access to any authenticated user regardless of role
 */
export const verifyUser = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ 
      success: false, 
      message: "Usuario no autenticado.",
      code: 'NOT_AUTHENTICATED'
    });
  }

  // Cualquier usuario autenticado puede acceder
  next();
};

/**
 * Combined middleware: verifyToken + verifyAdmin
 * Convenience array for routes that require admin access
 * @example router.get('/admin-only', ...requireAdmin, handler);
 */
export const requireAdmin = [verifyToken, verifyAdmin];

/**
 * Combined middleware: verifyToken + verifyOperator
 * Convenience array for routes that require operator or admin access
 * @example router.post('/content', ...requireOperator, handler);
 */
export const requireOperator = [verifyToken, verifyOperator];

/**
 * Combined middleware: verifyToken + verifyUser
 * Convenience array for routes that require any authenticated user
 * @example router.get('/profile', ...requireAuth, handler);
 */
export const requireAuth = [verifyToken, verifyUser];

/**
 * Helper to create middleware array with token verification and role checking
 * Most flexible way to protect routes with specific role requirements
 * @param roles - One or more roles that are allowed to access the route
 * @returns Array of middleware functions [verifyToken, requireRole(...roles)]
 * 
 * @example
 * // Only admin
 * router.delete('/users/:id', ...withRoles('admin'), handler);
 * 
 * // Admin or operator
 * router.post('/content', ...withRoles('admin', 'operador'), handler);
 * 
 * // Any authenticated user
 * router.get('/profile', ...withRoles('admin', 'operador', 'cliente'), handler);
 */
export const withRoles = (...roles: UserRole[]) => [verifyToken, requireRole(...roles)];

/**
 * Utility function to check if a role has sufficient permissions
 * @param userRole - The role to check
 * @param requiredRole - The minimum required role
 * @returns true if userRole has equal or higher permissions than requiredRole
 */
export const hasRolePermission = (userRole: UserRole, requiredRole: UserRole): boolean => {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
};

/**
 * Middleware to check if user owns the resource or is admin
 * Useful for routes where users can only access their own data
 * @param getUserIdFromRequest - Function to extract the resource owner's ID from request
 * 
 * @example
 * router.get('/users/:id/profile', 
 *   verifyToken, 
 *   requireOwnerOrAdmin((req) => parseInt(req.params.id)),
 *   handler
 * );
 */
export const requireOwnerOrAdmin = (getUserIdFromRequest: (req: Request) => number) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ 
        success: false, 
        message: "Usuario no autenticado.",
        code: 'NOT_AUTHENTICATED'
      });
    }

    const resourceOwnerId = getUserIdFromRequest(req);
    const isOwner = req.user.id === resourceOwnerId;
    const isAdmin = req.user.tipo_user === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ 
        success: false, 
        message: "No tienes permiso para acceder a este recurso.",
        code: 'NOT_OWNER'
      });
    }

    next();
  };
};
