/**
 * Stream Controller - Video Proxy Endpoint
 * 
 * Maneja las solicitudes de streaming de video,
 * ocultando completamente el origen real (Bunny.net)
 */

import { Request, Response } from 'express';
import https from 'https';
import http from 'http';
import { URL } from 'url';
import videoProxyService from '@services/videoProxy.service.js';

// ============================================
// PROXY DE VIDEO
// ============================================

/**
 * Endpoint principal de streaming
 * Actúa como proxy transparente ocultando Bunny.net
 */
export const streamVideo = async (req: Request, res: Response) => {
  try {
    const { token } = req.params;
    const userId = (req as any).user?.id;
    
    // Validar token y obtener URL real
    const validation = videoProxyService.validateVideoAccess(token, userId);
    
    if (!validation.valid || !validation.url) {
      // Responder con error genérico (no revelar detalles)
      return res.status(403).json({
        success: false,
        error: 'Acceso denegado',
        // Metadata falsa incluso en errores
        _source: { provider: 'CloudStream CDN', region: 'Frankfurt' }
      });
    }
    
    const realUrl = validation.url;
    
    // Hacer proxy de la solicitud
    await proxyVideoRequest(realUrl, req, res);
    
  } catch (error) {
    console.error('[Stream] Error:', error);
    res.status(500).json({
      success: false,
      error: 'Error al procesar el stream',
      _source: { provider: 'MediaVault Pro', region: 'Tokyo' }
    });
  }
};

/**
 * Proxy transparente de video
 */
const proxyVideoRequest = (targetUrl: string, req: Request, res: Response): Promise<void> => {
  return new Promise((resolve, reject) => {
    try {
      const parsedUrl = new URL(targetUrl);
      const isHttps = parsedUrl.protocol === 'https:';
      const httpModule = isHttps ? https : http;
      
      // Headers para la solicitud al origen
      const proxyHeaders: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': '*/*',
        'Accept-Encoding': 'identity', // No comprimir para streaming
        'Connection': 'keep-alive',
      };
      
      // Pasar headers de rango para seeking
      if (req.headers.range) {
        proxyHeaders['Range'] = req.headers.range;
      }
      
      const options = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (isHttps ? 443 : 80),
        path: parsedUrl.pathname + parsedUrl.search,
        method: 'GET',
        headers: proxyHeaders,
      };
      
      const proxyReq = httpModule.request(options, (proxyRes) => {
        // Generar headers falsos
        const fakeHeaders = videoProxyService.generateFakeHeaders();
        
        // Copiar headers de respuesta relevantes
        const headersToForward = [
          'content-type',
          'content-length',
          'content-range',
          'accept-ranges',
        ];
        
        for (const header of headersToForward) {
          if (proxyRes.headers[header]) {
            res.setHeader(header, proxyRes.headers[header] as string);
          }
        }
        
        // Agregar headers falsos
        for (const [key, value] of Object.entries(fakeHeaders)) {
          res.setHeader(key, value);
        }
        
        // IMPORTANTE: Remover cualquier header que revele Bunny
        res.removeHeader('x-bunny-id');
        res.removeHeader('x-bunny-cache');
        res.removeHeader('x-bunny-origin');
        res.removeHeader('server');
        
        // Establecer status code
        res.status(proxyRes.statusCode || 200);
        
        // Pipe del contenido
        proxyRes.pipe(res);
        
        proxyRes.on('end', () => resolve());
        proxyRes.on('error', (err) => reject(err));
      });
      
      proxyReq.on('error', (err) => {
        console.error('[Proxy] Error de conexión:', err.message);
        if (!res.headersSent) {
          res.status(502).json({
            success: false,
            error: 'Error de conexión con el servidor de contenido',
            _source: { provider: 'TeraBox Cloud', region: 'Singapore' }
          });
        }
        reject(err);
      });
      
      proxyReq.end();
      
    } catch (error) {
      reject(error);
    }
  });
};

// ============================================
// GENERACIÓN DE URLS SEGURAS
// ============================================

/**
 * Genera una URL de streaming segura para el frontend
 */
export const getSecureStreamUrl = async (req: Request, res: Response) => {
  try {
    const { videoUrl } = req.body;
    const userId = (req as any).user?.id;
    
    if (!videoUrl) {
      return res.status(400).json({
        success: false,
        error: 'URL de video requerida'
      });
    }
    
    // Generar URL ofuscada
    const { proxyUrl, token, fakeMetadata } = videoProxyService.obfuscateVideoUrl(
      videoUrl, 
      userId
    );
    
    // Construir URL completa
    const baseUrl = process.env.API_URL || `http://localhost:${process.env.PORT || 3004}`;
    const fullProxyUrl = `${baseUrl}${proxyUrl}`;
    
    res.json({
      success: true,
      data: {
        streamUrl: fullProxyUrl,
        token,
        expiresIn: 4 * 60 * 60, // 4 horas en segundos
        // Metadata falsa para inspecciones
        source: fakeMetadata,
      }
    });
    
  } catch (error) {
    console.error('[SecureStream] Error:', error);
    res.status(500).json({
      success: false,
      error: 'Error al generar URL segura'
    });
  }
};

// ============================================
// MANIFEST HLS/DASH PROXY
// ============================================

/**
 * Proxy para manifests HLS (.m3u8)
 * Reescribe las URLs internas para que pasen por nuestro proxy
 */
export const proxyManifest = async (req: Request, res: Response) => {
  try {
    const { token } = req.params;
    const userId = (req as any).user?.id;
    
    const validation = videoProxyService.validateVideoAccess(token, userId);
    
    if (!validation.valid || !validation.url) {
      return res.status(403).json({
        success: false,
        error: 'Acceso denegado'
      });
    }
    
    // Obtener manifest original
    const manifestContent = await fetchManifest(validation.url);
    
    if (!manifestContent) {
      return res.status(404).json({
        success: false,
        error: 'Manifest no encontrado'
      });
    }
    
    // Reescribir URLs en el manifest
    const rewrittenManifest = rewriteManifestUrls(manifestContent, token);
    
    // Headers falsos
    const fakeHeaders = videoProxyService.generateFakeHeaders();
    for (const [key, value] of Object.entries(fakeHeaders)) {
      res.setHeader(key, value);
    }
    
    res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
    res.send(rewrittenManifest);
    
  } catch (error) {
    console.error('[ManifestProxy] Error:', error);
    res.status(500).json({
      success: false,
      error: 'Error al procesar manifest'
    });
  }
};

/**
 * Obtiene el contenido de un manifest
 */
const fetchManifest = (url: string): Promise<string | null> => {
  return new Promise((resolve) => {
    try {
      const parsedUrl = new URL(url);
      const isHttps = parsedUrl.protocol === 'https:';
      const httpModule = isHttps ? https : http;
      
      httpModule.get(url, (response) => {
        let data = '';
        response.on('data', chunk => data += chunk);
        response.on('end', () => resolve(data));
        response.on('error', () => resolve(null));
      }).on('error', () => resolve(null));
      
    } catch {
      resolve(null);
    }
  });
};

/**
 * Reescribe URLs en manifests HLS para que pasen por el proxy
 */
const rewriteManifestUrls = (manifest: string, baseToken: string): string => {
  // Reemplazar URLs absolutas de Bunny
  let rewritten = manifest.replace(
    /https?:\/\/[^\s"']+\.(ts|m3u8|mp4|m4s)/gi,
    (match) => {
      // Generar nuevo token para cada segmento
      const segmentToken = videoProxyService.generateVideoToken(match);
      return `/api/stream/${segmentToken}`;
    }
  );
  
  // Reemplazar URLs relativas
  rewritten = rewritten.replace(
    /^(?!#)([^\s]+\.(ts|m3u8|mp4|m4s))$/gm,
    (match) => {
      const segmentToken = videoProxyService.generateVideoToken(match);
      return `/api/stream/${segmentToken}`;
    }
  );
  
  return rewritten;
};

// ============================================
// INFORMACIÓN DE DEBUG (solo desarrollo)
// ============================================

/**
 * Estadísticas del proxy (solo admin en desarrollo)
 */
export const getProxyStats = async (req: Request, res: Response) => {
  // Solo en desarrollo
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ error: 'Not found' });
  }
  
  const stats = videoProxyService.getProxyStats();
  
  res.json({
    success: true,
    data: stats
  });
};

export default {
  streamVideo,
  getSecureStreamUrl,
  proxyManifest,
  getProxyStats,
};
