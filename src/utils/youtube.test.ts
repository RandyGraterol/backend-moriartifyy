/**
 * Tests unitarios para utilidades de YouTube
 * 
 * Prueba todas las funciones del módulo youtube.ts
 */

import {
  parseYouTubeUrl,
  isValidYouTubeUrl,
  extractVideoId,
  getYouTubeEmbedUrl,
  getYouTubeThumbnail,
  isValidVideoId
} from './youtube.js';

describe('YouTube Utilities', () => {
  
  describe('parseYouTubeUrl', () => {
    it('should parse standard youtube.com/watch URL', () => {
      const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      const result = parseYouTubeUrl(url);
      
      expect(result.isValid).toBe(true);
      expect(result.videoId).toBe('dQw4w9WgXcQ');
      expect(result.originalUrl).toBe(url);
    });

    it('should parse youtu.be short URL', () => {
      const url = 'https://youtu.be/dQw4w9WgXcQ';
      const result = parseYouTubeUrl(url);
      
      expect(result.isValid).toBe(true);
      expect(result.videoId).toBe('dQw4w9WgXcQ');
    });

    it('should parse youtube.com/embed URL', () => {
      const url = 'https://www.youtube.com/embed/dQw4w9WgXcQ';
      const result = parseYouTubeUrl(url);
      
      expect(result.isValid).toBe(true);
      expect(result.videoId).toBe('dQw4w9WgXcQ');
    });

    it('should parse mobile youtube URL', () => {
      const url = 'https://m.youtube.com/watch?v=dQw4w9WgXcQ';
      const result = parseYouTubeUrl(url);
      
      expect(result.isValid).toBe(true);
      expect(result.videoId).toBe('dQw4w9WgXcQ');
    });

    it('should parse URL with additional parameters', () => {
      const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s&list=PLtest';
      const result = parseYouTubeUrl(url);
      
      expect(result.isValid).toBe(true);
      expect(result.videoId).toBe('dQw4w9WgXcQ');
    });

    it('should handle invalid URL', () => {
      const url = 'https://vimeo.com/123456';
      const result = parseYouTubeUrl(url);
      
      expect(result.isValid).toBe(false);
      expect(result.videoId).toBeNull();
    });

    it('should handle empty string', () => {
      const result = parseYouTubeUrl('');
      
      expect(result.isValid).toBe(false);
      expect(result.videoId).toBeNull();
    });

    it('should handle null/undefined', () => {
      const result1 = parseYouTubeUrl(null as any);
      const result2 = parseYouTubeUrl(undefined as any);
      
      expect(result1.isValid).toBe(false);
      expect(result2.isValid).toBe(false);
    });
  });

  describe('isValidYouTubeUrl', () => {
    it('should return true for valid YouTube URLs', () => {
      expect(isValidYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(true);
      expect(isValidYouTubeUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(true);
      expect(isValidYouTubeUrl('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe(true);
    });

    it('should return false for invalid URLs', () => {
      expect(isValidYouTubeUrl('https://vimeo.com/123456')).toBe(false);
      expect(isValidYouTubeUrl('https://example.com')).toBe(false);
      expect(isValidYouTubeUrl('')).toBe(false);
      expect(isValidYouTubeUrl('not a url')).toBe(false);
    });
  });

  describe('extractVideoId', () => {
    it('should extract video ID from various URL formats', () => {
      expect(extractVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
      expect(extractVideoId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
      expect(extractVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    });

    it('should return null for invalid URLs', () => {
      expect(extractVideoId('https://vimeo.com/123456')).toBeNull();
      expect(extractVideoId('')).toBeNull();
    });
  });

  describe('getYouTubeEmbedUrl', () => {
    it('should generate embed URL with default options', () => {
      const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      const embedUrl = getYouTubeEmbedUrl(url);
      
      expect(embedUrl).toContain('https://www.youtube.com/embed/dQw4w9WgXcQ');
      expect(embedUrl).toContain('autoplay=1');
      expect(embedUrl).toContain('mute=1');
      expect(embedUrl).toContain('loop=1');
      expect(embedUrl).toContain('playlist=dQw4w9WgXcQ');
      expect(embedUrl).toContain('controls=0');
      expect(embedUrl).toContain('rel=0');
      expect(embedUrl).toContain('modestbranding=1');
      expect(embedUrl).toContain('playsinline=1');
    });

    it('should generate embed URL with custom options', () => {
      const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      const embedUrl = getYouTubeEmbedUrl(url, {
        autoplay: false,
        controls: true,
        loop: false
      });
      
      expect(embedUrl).toContain('https://www.youtube.com/embed/dQw4w9WgXcQ');
      expect(embedUrl).not.toContain('autoplay=1');
      expect(embedUrl).toContain('controls=1');
      expect(embedUrl).not.toContain('loop=1');
    });

    it('should return null for invalid URL', () => {
      const embedUrl = getYouTubeEmbedUrl('https://vimeo.com/123456');
      expect(embedUrl).toBeNull();
    });

    it('should work with youtu.be URLs', () => {
      const url = 'https://youtu.be/dQw4w9WgXcQ';
      const embedUrl = getYouTubeEmbedUrl(url);
      
      expect(embedUrl).toContain('https://www.youtube.com/embed/dQw4w9WgXcQ');
    });
  });

  describe('getYouTubeThumbnail', () => {
    it('should generate thumbnail URL with default quality', () => {
      const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      const thumbnail = getYouTubeThumbnail(url);
      
      expect(thumbnail).toBe('https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
    });

    it('should generate thumbnail URL with custom quality', () => {
      const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      
      expect(getYouTubeThumbnail(url, 'default')).toContain('default.jpg');
      expect(getYouTubeThumbnail(url, 'medium')).toContain('mqdefault.jpg');
      expect(getYouTubeThumbnail(url, 'high')).toContain('hqdefault.jpg');
      expect(getYouTubeThumbnail(url, 'standard')).toContain('sddefault.jpg');
      expect(getYouTubeThumbnail(url, 'maxres')).toContain('maxresdefault.jpg');
    });

    it('should return null for invalid URL', () => {
      const thumbnail = getYouTubeThumbnail('https://vimeo.com/123456');
      expect(thumbnail).toBeNull();
    });
  });

  describe('isValidVideoId', () => {
    it('should return true for valid video IDs', () => {
      expect(isValidVideoId('dQw4w9WgXcQ')).toBe(true);
      expect(isValidVideoId('YoHD9XEInc0')).toBe(true);
      expect(isValidVideoId('_-1234567890')).toBe(true);
    });

    it('should return false for invalid video IDs', () => {
      expect(isValidVideoId('short')).toBe(false); // Too short
      expect(isValidVideoId('toolongvideoid123')).toBe(false); // Too long
      expect(isValidVideoId('invalid@char')).toBe(false); // Invalid character
      expect(isValidVideoId('')).toBe(false); // Empty
      expect(isValidVideoId(null as any)).toBe(false); // Null
      expect(isValidVideoId(undefined as any)).toBe(false); // Undefined
    });
  });

  describe('Edge cases', () => {
    it('should handle URLs with special characters', () => {
      const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&feature=share';
      const result = parseYouTubeUrl(url);
      
      expect(result.isValid).toBe(true);
      expect(result.videoId).toBe('dQw4w9WgXcQ');
    });

    it('should handle URLs without protocol', () => {
      const url = 'youtube.com/watch?v=dQw4w9WgXcQ';
      const result = parseYouTubeUrl(url);
      
      expect(result.isValid).toBe(true);
      expect(result.videoId).toBe('dQw4w9WgXcQ');
    });

    it('should handle video IDs with hyphens and underscores', () => {
      const url = 'https://www.youtube.com/watch?v=_-1234567890';
      const result = parseYouTubeUrl(url);
      
      expect(result.isValid).toBe(true);
      expect(result.videoId).toBe('_-1234567890');
    });
  });
});
