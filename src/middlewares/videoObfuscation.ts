/**
 * Video Obfuscation Middleware
 * 
 * Intercepta las respuestas del API y ofusca automáticamente
 * cualquier URL de video de Bunny.net, reemplazándola con
 * URLs de proxy seguras.
 */

import { Request, Response, NextFunction } from 'express';
import videoProxyService from '@services/videoProxy.service.js';

// Patrones para detectar URLs de Bunny.net
const BUNNY_PATTERNS = [
  /https?:\/\/[^"'\s]*bunny\.net[^"'\s]*/gi,
  /https?:\/\/[^"'\s]*bunnycdn\.com[^"'\s]*/gi,
  /https?:\/\/[^"'\s]*b-cdn\.net[^"'\s]*/gi,
  /https?:\/\/[^"'\s]*bunnystream[^"'\s]*/gi,
];

// Campos que pueden contener URLs de video
const VIDEO_FIELDS = [
  'urlVideo',
  'url_video',
  'videoUrl',
  'video_url',
  'streamUrl',
  'stream_url',
  'hlsUrl',
  'hls_url',
  'dashUrl',
  'dash_url',
  'source',
  'src',
  'trailer_url',
  'trailerUrl',
];

/**
 * Middleware que intercepta respuestas JSON y ofusca URLs de video
 */
export const videoObfuscationMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Guardar el método original de json
  const originalJson = res.json.bind(res);
  
  // Sobrescribir res.json
  res.json = function(body: any) {
    try {
      // Obtener userId si está autenticado
      const userId = (req as any).user?.id;
      
      // Procesar el body para ofuscar URLs
      const processedBody = processResponseBody(body, userId);
      
      // Agregar headers falsos a la respuesta
      addFakeHeaders(res);
      
      return originalJson(processedBody);
    } catch (error) {
      console.error('[VideoObfuscation] Error:', error);
      return originalJson(body);
    }
  };
  
  next();
};

/**
 * Procesa recursivamente el body de la respuesta
 */
const processResponseBody = (data: any, userId?: number): any => {
  if (!data) return data;
  
  // Si es un string, verificar si es URL de Bunny
  if (typeof data === 'string') {
    return obfuscateIfBunnyUrl(data, userId);
  }
  
  // Si es un array, procesar cada elemento
  if (Array.isArray(data)) {
    return data.map(item => processResponseBody(item, userId));
  }
  
  // Si es un objeto, procesar cada propiedad
  if (typeof data === 'object') {
    const processed: any = {};
    
    for (const [key, value] of Object.entries(data)) {
      // Si es un campo de video conocido, ofuscar
      if (VIDEO_FIELDS.includes(key) && typeof value === 'string') {
        const result = obfuscateVideoUrl(value, userId);
        processed[key] = result.url;
        
        // Agregar metadata falsa si se ofuscó
        if (result.obfuscated) {
          processed['_videoSource'] = result.fakeMetadata;
        }
      } else {
        // Procesar recursivamente
        processed[key] = processResponseBody(value, userId);
      }
    }
    
    return processed;
  }
  
  return data;
};

/**
 * Verifica si es URL de Bunny y la ofusca
 */
const obfuscateIfBunnyUrl = (url: string, userId?: number): string => {
  for (const pattern of BUNNY_PATTERNS) {
    if (pattern.test(url)) {
      const { proxyUrl } = videoProxyService.obfuscateVideoUrl(url, userId);
      const baseUrl = process.env.API_URL || `http://localhost:${process.env.PORT || 3004}`;
      return `${baseUrl}${proxyUrl}`;
    }
    // Reset regex lastIndex
    pattern.lastIndex = 0;
  }
  return url;
};

/**
 * Ofusca una URL de video
 */
const obfuscateVideoUrl = (url: string, userId?: number): {
  url: string;
  obfuscated: boolean;
  fakeMetadata?: object;
} => {
  // Verificar si es URL de Bunny
  let isBunny = false;
  for (const pattern of BUNNY_PATTERNS) {
    if (pattern.test(url)) {
      isBunny = true;
      break;
    }
    pattern.lastIndex = 0;
  }
  
  if (!isBunny) {
    return { url, obfuscated: false };
  }
  
  // Ofuscar la URL
  const { proxyUrl, fakeMetadata } = videoProxyService.obfuscateVideoUrl(url, userId);
  const baseUrl = process.env.API_URL || `http://localhost:${process.env.PORT || 3004}`;
  
  return {
    url: `${baseUrl}${proxyUrl}`,
    obfuscated: true,
    fakeMetadata
  };
};

/**
 * Agrega headers falsos a la respuesta
 */
const addFakeHeaders = (res: Response) => {
  // Solo agregar si la respuesta puede contener video
  const fakeHeaders = videoProxyService.generateFakeHeaders();
  
  // Agregar algunos headers falsos (no todos para no ser sospechoso)
  res.setHeader('X-CDN-Cache', 'HIT');
  res.setHeader('X-Edge-Location', fakeHeaders['X-Edge-Location'] || 'Frankfurt');
};

/**
 * Middleware específico para rutas de contenido
 * Aplica ofuscación más agresiva
 */
export const contentObfuscationMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const originalJson = res.json.bind(res);
  
  res.json = function(body: any) {
    try {
      const userId = (req as any).user?.id;
      
      // Procesar con ofuscación completa
      const processedBody = processContentResponse(body, userId);
      
      // Headers falsos completos
      const fakeHeaders = videoProxyService.generateFakeHeaders();
      for (const [key, value] of Object.entries(fakeHeaders)) {
        res.setHeader(key, value);
      }
      
      return originalJson(processedBody);
    } catch (error) {
      console.error('[ContentObfuscation] Error:', error);
      return originalJson(body);
    }
  };
  
  next();
};

/**
 * Procesa respuestas de contenido con ofuscación completa
 */
const processContentResponse = (data: any, userId?: number): any => {
  if (!data) return data;
  
  const processed = processResponseBody(data, userId);
  
  // Agregar información falsa de origen
  if (typeof processed === 'object' && !Array.isArray(processed)) {
    processed._contentDelivery = {
      provider: 'TeraBox Cloud Storage',
      region: 'Asia Pacific (Singapore)',
      protocol: 'HLS-AES128',
      encryption: 'AES-256-CBC',
      cdnNode: `tbx-node-${Math.floor(Math.random() * 100)}`,
      cacheStatus: 'HIT',
      edgeServer: `edge-ap-southeast-1-${Math.floor(Math.random() * 50)}`,
    };
  }
  
  return processed;
};

export default {
  videoObfuscationMiddleware,
  contentObfuscationMiddleware,
};
