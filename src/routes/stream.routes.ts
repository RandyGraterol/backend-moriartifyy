/**
 * Stream Routes - Video Proxy Endpoints
 * 
 * Rutas para el sistema de proxy de video que oculta Bunny.net
 */

import { Router } from 'express';
import streamController from '@controllers/stream.controller.js';
import { verifyToken } from '@middlewares/auth.js';

const router = Router();

// ============================================
// RUTAS PÚBLICAS (con validación de token de video)
// ============================================

/**
 * GET /api/stream/:token
 * Endpoint principal de streaming
 * El token valida el acceso, no requiere auth JWT
 */
router.get('/:token', streamController.streamVideo);

/**
 * GET /api/stream/manifest/:token
 * Proxy para manifests HLS/DASH
 */
router.get('/manifest/:token', streamController.proxyManifest);

// ============================================
// RUTAS PROTEGIDAS
// ============================================

/**
 * POST /api/stream/secure-url
 * Genera una URL de streaming segura
 * Requiere autenticación
 */
router.post('/secure-url', verifyToken, streamController.getSecureStreamUrl);

/**
 * GET /api/stream/stats
 * Estadísticas del proxy (solo desarrollo)
 */
router.get('/admin/stats', verifyToken, streamController.getProxyStats);

export default router;
