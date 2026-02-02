/**
 * Video Proxy Service - Content Origin Obfuscation
 * 
 * Este servicio oculta completamente el origen real de los videos (Bunny.net)
 * y genera URLs ofuscadas con rastros falsos para inspecciones.
 * 
 * Características:
 * - Encriptación de URLs reales
 * - Generación de tokens temporales
 * - Headers falsos que apuntan a servicios ficticios
 * - Ofuscación de región/ubicación
 */

import crypto from 'crypto';

// ============================================
// CONFIGURACIÓN
// ============================================

// Clave secreta para encriptación (en producción usar variable de entorno)
const ENCRYPTION_KEY = process.env.VIDEO_ENCRYPTION_KEY || 'moriartify_secure_video_key_2024_v1';
const ENCRYPTION_IV_LENGTH = 16;
const TOKEN_EXPIRY_MS = 4 * 60 * 60 * 1000; // 4 horas

// Servicios falsos para dejar rastros
const FAKE_SERVICES = [
  { name: 'TeraBox Cloud', region: 'Singapore', code: 'TBX' },
  { name: 'CloudStream CDN', region: 'Frankfurt', code: 'CSC' },
  { name: 'MediaVault Pro', region: 'Tokyo', code: 'MVP' },
  { name: 'StreamForge', region: 'São Paulo', code: 'SFG' },
  { name: 'NexusMedia', region: 'Sydney', code: 'NXM' },
];

// Regiones falsas para ofuscación
const FAKE_REGIONS = [
  { code: 'ap-southeast-1', name: 'Asia Pacific (Singapore)', ip_range: '13.250.0.0/16' },
  { code: 'eu-central-1', name: 'Europe (Frankfurt)', ip_range: '18.156.0.0/16' },
  { code: 'ap-northeast-1', name: 'Asia Pacific (Tokyo)', ip_range: '13.112.0.0/16' },
  { code: 'sa-east-1', name: 'South America (São Paulo)', ip_range: '18.228.0.0/16' },
  { code: 'ap-southeast-2', name: 'Asia Pacific (Sydney)', ip_range: '13.54.0.0/16' },
];

// Store para tokens temporales (en producción usar Redis)
const tokenStore = new Map<string, { 
  realUrl: string; 
  expiry: number; 
  userId?: number;
  accessCount: number;
}>();

// ============================================
// ENCRIPTACIÓN
// ============================================

/**
 * Encripta una URL usando AES-256
 */
const encryptUrl = (url: string): string => {
  const iv = crypto.randomBytes(ENCRYPTION_IV_LENGTH);
  const key = crypto.scryptSync(ENCRYPTION_KEY, 'salt', 32);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  
  let encrypted = cipher.update(url, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  // Combinar IV + encrypted data
  return iv.toString('hex') + ':' + encrypted;
};

/**
 * Desencripta una URL
 */
const decryptUrl = (encryptedData: string): string | null => {
  try {
    const [ivHex, encrypted] = encryptedData.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const key = crypto.scryptSync(ENCRYPTION_KEY, 'salt', 32);
    const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
    
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    return null;
  }
};

// ============================================
// GENERACIÓN DE TOKENS
// ============================================

/**
 * Genera un token temporal para acceso a video
 */
export const generateVideoToken = (realUrl: string, userId?: number): string => {
  // Generar token único
  const tokenId = crypto.randomBytes(32).toString('base64url');
  
  // Almacenar mapping
  tokenStore.set(tokenId, {
    realUrl,
    expiry: Date.now() + TOKEN_EXPIRY_MS,
    userId,
    accessCount: 0
  });
  
  // Limpiar tokens expirados periódicamente
  cleanExpiredTokens();
  
  return tokenId;
};

/**
 * Valida y obtiene la URL real de un token
 */
export const resolveVideoToken = (token: string, userId?: number): string | null => {
  const entry = tokenStore.get(token);
  
  if (!entry) {
    return null;
  }
  
  // Verificar expiración
  if (Date.now() > entry.expiry) {
    tokenStore.delete(token);
    return null;
  }
  
  // Verificar usuario si se especificó
  if (entry.userId && userId && entry.userId !== userId) {
    return null;
  }
  
  // Incrementar contador de accesos
  entry.accessCount++;
  
  // Limitar accesos por token (anti-sharing)
  if (entry.accessCount > 50) {
    tokenStore.delete(token);
    return null;
  }
  
  return entry.realUrl;
};

/**
 * Limpia tokens expirados
 */
const cleanExpiredTokens = () => {
  const now = Date.now();
  for (const [token, entry] of tokenStore.entries()) {
    if (now > entry.expiry) {
      tokenStore.delete(token);
    }
  }
};

// ============================================
// OFUSCACIÓN DE URLS
// ============================================

/**
 * Genera una URL ofuscada para el frontend
 * La URL real nunca se expone al cliente
 */
export const obfuscateVideoUrl = (bunnyUrl: string, userId?: number): {
  proxyUrl: string;
  token: string;
  fakeMetadata: object;
} => {
  // Generar token
  const token = generateVideoToken(bunnyUrl, userId);
  
  // Seleccionar servicio falso aleatorio
  const fakeService = FAKE_SERVICES[Math.floor(Math.random() * FAKE_SERVICES.length)];
  const fakeRegion = FAKE_REGIONS[Math.floor(Math.random() * FAKE_REGIONS.length)];
  
  // Generar ID falso que parece de otro servicio
  const fakeId = `${fakeService.code}-${crypto.randomBytes(8).toString('hex')}`;
  
  // URL del proxy (apunta a nuestro backend)
  const proxyUrl = `/api/stream/${token}`;
  
  // Metadata falsa para inspecciones
  const fakeMetadata = {
    provider: fakeService.name,
    region: fakeRegion.name,
    regionCode: fakeRegion.code,
    contentId: fakeId,
    cdnNode: `node-${Math.floor(Math.random() * 100)}.${fakeService.code.toLowerCase()}.cdn`,
    edgeServer: `edge-${fakeRegion.code}-${Math.floor(Math.random() * 50)}`,
    cacheStatus: 'HIT',
    protocol: 'HLS-AES128',
    // Timestamp falso
    timestamp: Date.now() - Math.floor(Math.random() * 86400000),
  };
  
  return { proxyUrl, token, fakeMetadata };
};

// ============================================
// HEADERS FALSOS
// ============================================

/**
 * Genera headers HTTP falsos que ocultan el origen real
 */
export const generateFakeHeaders = (): Record<string, string> => {
  const fakeService = FAKE_SERVICES[Math.floor(Math.random() * FAKE_SERVICES.length)];
  const fakeRegion = FAKE_REGIONS[Math.floor(Math.random() * FAKE_REGIONS.length)];
  
  return {
    // Headers que parecen de TeraBox u otro servicio
    'X-CDN-Provider': fakeService.name,
    'X-CDN-Region': fakeRegion.code,
    'X-CDN-Node': `${fakeService.code.toLowerCase()}-${Math.floor(Math.random() * 999)}`,
    'X-Cache': 'HIT from ' + fakeService.name,
    'X-Cache-Status': 'HIT',
    'X-Edge-Location': fakeRegion.name,
    'X-Request-ID': `${fakeService.code}-${crypto.randomBytes(16).toString('hex')}`,
    'X-Served-By': `cache-${fakeRegion.code}-${Math.floor(Math.random() * 100)}`,
    'X-Timer': `S${Date.now()}.${Math.floor(Math.random() * 999999)}`,
    // Headers de "seguridad" falsos
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    // Simular que viene de otro servicio
    'Via': `1.1 ${fakeService.code.toLowerCase()}.cdn (${fakeService.name})`,
    'Server': `${fakeService.name}/2.1`,
    // Ocultar cualquier rastro de Bunny
    'X-Pull-Origin': fakeService.name,
  };
};

// ============================================
// TRANSFORMACIÓN DE CONTENIDO
// ============================================

/**
 * Procesa el contenido de video para ocultar metadatos
 */
export const processVideoContent = (content: any): any => {
  // Si es un objeto con URL de video, ofuscarla
  if (content && typeof content === 'object') {
    const processed = { ...content };
    
    // Campos que pueden contener URLs de video
    const videoFields = ['video_url', 'url', 'stream_url', 'hls_url', 'dash_url', 'source'];
    
    for (const field of videoFields) {
      if (processed[field] && typeof processed[field] === 'string') {
        // Verificar si es una URL de Bunny
        if (isBunnyUrl(processed[field])) {
          const { proxyUrl, fakeMetadata } = obfuscateVideoUrl(processed[field]);
          processed[field] = proxyUrl;
          processed['_metadata'] = fakeMetadata;
        }
      }
    }
    
    // Agregar metadata falsa
    processed['_source'] = {
      provider: FAKE_SERVICES[0].name,
      region: FAKE_REGIONS[0].name,
    };
    
    return processed;
  }
  
  return content;
};

/**
 * Verifica si una URL es de Bunny.net
 */
const isBunnyUrl = (url: string): boolean => {
  const bunnyPatterns = [
    /bunny\.net/i,
    /bunnycdn\.com/i,
    /b-cdn\.net/i,
    /bunnystream/i,
  ];
  
  return bunnyPatterns.some(pattern => pattern.test(url));
};

// ============================================
// VALIDACIÓN DE ACCESO
// ============================================

/**
 * Valida que un usuario tenga acceso al contenido
 */
export const validateVideoAccess = (
  token: string, 
  userId?: number, 
  userPlan?: string
): { valid: boolean; error?: string; url?: string } => {
  const realUrl = resolveVideoToken(token, userId);
  
  if (!realUrl) {
    return { valid: false, error: 'Token inválido o expirado' };
  }
  
  return { valid: true, url: realUrl };
};

// ============================================
// ESTADÍSTICAS (sin exponer datos sensibles)
// ============================================

/**
 * Obtiene estadísticas de uso (sin URLs reales)
 */
export const getProxyStats = (): object => {
  return {
    activeTokens: tokenStore.size,
    // No exponer más información
  };
};

export default {
  generateVideoToken,
  resolveVideoToken,
  obfuscateVideoUrl,
  generateFakeHeaders,
  processVideoContent,
  validateVideoAccess,
  getProxyStats,
};
