/**
 * Utilidades para trabajar con URLs de YouTube
 * 
 * Este módulo proporciona funciones para:
 * - Parsear URLs de YouTube en diferentes formatos
 * - Validar URLs de YouTube
 * - Generar URLs de embed con parámetros personalizados
 * - Extraer video IDs de URLs
 */

/**
 * Interface para el resultado del parsing de una URL de YouTube
 */
export interface YouTubeUrlParsed {
  isValid: boolean;
  videoId: string | null;
  originalUrl: string;
}

/**
 * Opciones para generar URL de embed de YouTube
 */
export interface YouTubeEmbedOptions {
  autoplay?: boolean;
  mute?: boolean;
  loop?: boolean;
  controls?: boolean;
  rel?: boolean;
  modestbranding?: boolean;
  playsinline?: boolean;
}

/**
 * Patrones de regex para diferentes formatos de URLs de YouTube
 * 
 * Soporta:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 * - https://m.youtube.com/watch?v=VIDEO_ID
 * - URLs con parámetros adicionales
 */
const YOUTUBE_PATTERNS = [
  // youtube.com/watch?v=VIDEO_ID
  /(?:youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
  
  // youtu.be/VIDEO_ID
  /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
  
  // youtube.com/embed/VIDEO_ID
  /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
  
  // m.youtube.com/watch?v=VIDEO_ID (mobile)
  /(?:m\.youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
  
  // youtube.com/watch?.*v=VIDEO_ID (con otros parámetros)
  /youtube\.com\/watch\?.*v=([a-zA-Z0-9_-]{11})/
];

/**
 * Parsea una URL de YouTube y extrae el video ID
 * 
 * @param url - URL de YouTube a parsear
 * @returns Objeto con información del parsing
 * 
 * @example
 * ```typescript
 * const result = parseYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
 * console.log(result.videoId); // 'dQw4w9WgXcQ'
 * console.log(result.isValid); // true
 * ```
 */
export function parseYouTubeUrl(url: string): YouTubeUrlParsed {
  if (!url || typeof url !== 'string') {
    return {
      isValid: false,
      videoId: null,
      originalUrl: url
    };
  }

  // Intentar con cada patrón
  for (const pattern of YOUTUBE_PATTERNS) {
    const match = url.match(pattern);
    if (match && match[1]) {
      return {
        isValid: true,
        videoId: match[1],
        originalUrl: url
      };
    }
  }

  // No se encontró un video ID válido
  return {
    isValid: false,
    videoId: null,
    originalUrl: url
  };
}

/**
 * Valida si una URL es una URL válida de YouTube
 * 
 * @param url - URL a validar
 * @returns true si es una URL válida de YouTube, false en caso contrario
 * 
 * @example
 * ```typescript
 * isValidYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'); // true
 * isValidYouTubeUrl('https://vimeo.com/123456'); // false
 * ```
 */
export function isValidYouTubeUrl(url: string): boolean {
  const parsed = parseYouTubeUrl(url);
  return parsed.isValid && parsed.videoId !== null;
}

/**
 * Extrae solo el video ID de una URL de YouTube
 * 
 * @param url - URL de YouTube
 * @returns Video ID o null si no es válida
 * 
 * @example
 * ```typescript
 * extractVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'); // 'dQw4w9WgXcQ'
 * extractVideoId('https://youtu.be/dQw4w9WgXcQ'); // 'dQw4w9WgXcQ'
 * ```
 */
export function extractVideoId(url: string): string | null {
  const parsed = parseYouTubeUrl(url);
  return parsed.videoId;
}

/**
 * Genera una URL de embed de YouTube con parámetros personalizados
 * 
 * @param url - URL de YouTube original
 * @param options - Opciones para el embed
 * @returns URL de embed o null si la URL no es válida
 * 
 * @example
 * ```typescript
 * const embedUrl = getYouTubeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ', {
 *   autoplay: true,
 *   mute: true,
 *   loop: true
 * });
 * // 'https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&mute=1&loop=1&playlist=dQw4w9WgXcQ...'
 * ```
 */
export function getYouTubeEmbedUrl(
  url: string,
  options: YouTubeEmbedOptions = {}
): string | null {
  const parsed = parseYouTubeUrl(url);
  
  if (!parsed.isValid || !parsed.videoId) {
    return null;
  }

  // Opciones por defecto
  const defaultOptions: YouTubeEmbedOptions = {
    autoplay: true,
    mute: true,
    loop: true,
    controls: false,
    rel: false,
    modestbranding: true,
    playsinline: true
  };

  // Combinar opciones
  const finalOptions = { ...defaultOptions, ...options };

  // Construir parámetros de URL
  const params = new URLSearchParams();
  
  if (finalOptions.autoplay) params.append('autoplay', '1');
  if (finalOptions.mute) params.append('mute', '1');
  if (finalOptions.loop) {
    params.append('loop', '1');
    // El parámetro playlist es requerido para que loop funcione
    params.append('playlist', parsed.videoId);
  }
  if (finalOptions.controls !== undefined) {
    params.append('controls', finalOptions.controls ? '1' : '0');
  }
  if (finalOptions.rel !== undefined) {
    params.append('rel', finalOptions.rel ? '1' : '0');
  }
  if (finalOptions.modestbranding) {
    params.append('modestbranding', '1');
  }
  if (finalOptions.playsinline) {
    params.append('playsinline', '1');
  }

  // Construir URL de embed
  return `https://www.youtube.com/embed/${parsed.videoId}?${params.toString()}`;
}

/**
 * Genera una URL de thumbnail de YouTube
 * 
 * @param url - URL de YouTube
 * @param quality - Calidad del thumbnail ('default', 'medium', 'high', 'standard', 'maxres')
 * @returns URL del thumbnail o null si la URL no es válida
 * 
 * @example
 * ```typescript
 * getYouTubeThumbnail('https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'high');
 * // 'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg'
 * ```
 */
export function getYouTubeThumbnail(
  url: string,
  quality: 'default' | 'medium' | 'high' | 'standard' | 'maxres' = 'high'
): string | null {
  const parsed = parseYouTubeUrl(url);
  
  if (!parsed.isValid || !parsed.videoId) {
    return null;
  }

  const qualityMap = {
    default: 'default.jpg',
    medium: 'mqdefault.jpg',
    high: 'hqdefault.jpg',
    standard: 'sddefault.jpg',
    maxres: 'maxresdefault.jpg'
  };

  return `https://img.youtube.com/vi/${parsed.videoId}/${qualityMap[quality]}`;
}

/**
 * Valida que un video ID tenga el formato correcto
 * 
 * @param videoId - Video ID a validar
 * @returns true si el formato es válido
 */
export function isValidVideoId(videoId: string): boolean {
  if (!videoId || typeof videoId !== 'string') {
    return false;
  }
  
  // Los video IDs de YouTube tienen exactamente 11 caracteres
  // y solo contienen letras, números, guiones y guiones bajos
  const videoIdPattern = /^[a-zA-Z0-9_-]{11}$/;
  return videoIdPattern.test(videoId);
}
