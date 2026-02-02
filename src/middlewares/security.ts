import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 100;
const RATE_LIMIT_MAX_AUTH_ATTEMPTS = 5;

const rateLimitStore = new Map<string, { count: number; resetTime: number }>();
const authAttemptStore = new Map<string, { count: number; resetTime: number; blocked: boolean }>();

export const getClientIP = (req: Request): string => {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    const ips = (typeof forwarded === 'string' ? forwarded : forwarded[0]).split(',');
    return ips[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
};

export const securityHeaders = (req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.removeHeader('X-Powered-By');
  next();
};

export const rateLimiter = (req: Request, res: Response, next: NextFunction) => {
  const clientIP = getClientIP(req);
  const now = Date.now();
  const entry = rateLimitStore.get(clientIP);
  
  if (!entry || now > entry.resetTime) {
    rateLimitStore.set(clientIP, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    return next();
  }
  
  entry.count++;
  if (entry.count > RATE_LIMIT_MAX_REQUESTS) {
    return res.status(429).json({ success: false, error: 'Demasiadas solicitudes' });
  }
  next();
};

export const authRateLimiter = (req: Request, res: Response, next: NextFunction) => {
  const clientIP = getClientIP(req);
  const now = Date.now();
  const entry = authAttemptStore.get(clientIP);
  
  if (!entry || now > entry.resetTime) {
    authAttemptStore.set(clientIP, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS, blocked: false });
    return next();
  }
  
  if (entry.blocked) {
    return res.status(429).json({ success: false, error: 'Cuenta bloqueada temporalmente', blocked: true });
  }
  
  entry.count++;
  if (entry.count > RATE_LIMIT_MAX_AUTH_ATTEMPTS) {
    entry.blocked = true;
    entry.resetTime = now + (30 * 60 * 1000);
    return res.status(429).json({ success: false, error: 'Demasiados intentos fallidos', blocked: true });
  }
  next();
};

export const resetAuthAttempts = (ip: string) => {
  authAttemptStore.delete(ip);
};


export const sanitizeString = (input: string): string => {
  if (!input || typeof input !== 'string') return '';
  return input.replace(/[<>]/g, '').replace(/javascript:/gi, '').replace(/on\w+=/gi, '').trim();
};

export const sanitizeBody = (req: Request, res: Response, next: NextFunction) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObject(req.body);
  }
  next();
};

const sanitizeObject = (obj: any): any => {
  if (typeof obj === 'string') return sanitizeString(obj);
  if (Array.isArray(obj)) return obj.map(item => sanitizeObject(item));
  if (obj && typeof obj === 'object') {
    const sanitized: any = {};
    for (const [key, value] of Object.entries(obj)) {
      if (key.toLowerCase().includes('password')) {
        sanitized[key] = value;
      } else {
        sanitized[key] = sanitizeObject(value);
      }
    }
    return sanitized;
  }
  return obj;
};

export const validateTokenFormat = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return res.status(401).json({ success: false, error: 'Formato de token invalido' });
    }
    const token = parts[1];
    const jwtParts = token.split('.');
    if (jwtParts.length !== 3) {
      return res.status(401).json({ success: false, error: 'Token malformado' });
    }
  }
  next();
};

export const attackDetection = (req: Request, res: Response, next: NextFunction) => {
  const suspiciousPatterns = [
    /(\%27)|(\')|(\-\-)|(\%23)|(#)/i,
    /<script[^>]*>[\s\S]*?<\/script>/gi,
    /union[\s\S]+select/gi,
    /\.\.\//g,
  ];
  
  const checkValue = (value: string): boolean => {
    return suspiciousPatterns.some(pattern => pattern.test(value));
  };
  
  if (checkValue(req.url)) {
    return res.status(400).json({ success: false, error: 'Solicitud invalida' });
  }
  
  for (const [, value] of Object.entries(req.query)) {
    if (typeof value === 'string' && checkValue(value)) {
      return res.status(400).json({ success: false, error: 'Solicitud invalida' });
    }
  }
  
  if (req.body) {
    const bodyStr = JSON.stringify(req.body);
    if (checkValue(bodyStr)) {
      return res.status(400).json({ success: false, error: 'Solicitud invalida' });
    }
  }
  
  next();
};

export const generateRequestId = (): string => {
  return crypto.randomBytes(16).toString('hex');
};

export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const requestId = generateRequestId();
  req.headers['x-request-id'] = requestId;
  res.setHeader('X-Request-ID', requestId);
  next();
};
