/**
 * Script de prueba manual para utilidades de YouTube
 * 
 * Ejecuta pruebas de todas las funciones del módulo youtube.ts
 */

import {
  parseYouTubeUrl,
  isValidYouTubeUrl,
  extractVideoId,
  getYouTubeEmbedUrl,
  getYouTubeThumbnail,
  isValidVideoId
} from '../../utils/youtube.js';

let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  ✅ ${message}`);
    passedTests++;
  } else {
    console.log(`  ❌ ${message}`);
    failedTests++;
  }
}

function assertEquals(actual: any, expected: any, message: string) {
  if (actual === expected) {
    console.log(`  ✅ ${message}`);
    passedTests++;
  } else {
    console.log(`  ❌ ${message}`);
    console.log(`     Expected: ${expected}`);
    console.log(`     Actual: ${actual}`);
    failedTests++;
  }
}

function assertContains(str: string | null, substring: string, message: string) {
  if (str && str.includes(substring)) {
    console.log(`  ✅ ${message}`);
    passedTests++;
  } else {
    console.log(`  ❌ ${message}`);
    console.log(`     String: ${str}`);
    console.log(`     Should contain: ${substring}`);
    failedTests++;
  }
}

console.log('🧪 Iniciando pruebas de utilidades de YouTube...\n');

// Test 1: parseYouTubeUrl
console.log('📝 Test 1: parseYouTubeUrl');
const url1 = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const result1 = parseYouTubeUrl(url1);
assert(result1.isValid === true, 'Debe parsear URL estándar de YouTube');
assertEquals(result1.videoId, 'dQw4w9WgXcQ', 'Debe extraer video ID correcto');

const url2 = 'https://youtu.be/dQw4w9WgXcQ';
const result2 = parseYouTubeUrl(url2);
assert(result2.isValid === true, 'Debe parsear URL corta youtu.be');
assertEquals(result2.videoId, 'dQw4w9WgXcQ', 'Debe extraer video ID de youtu.be');

const url3 = 'https://www.youtube.com/embed/dQw4w9WgXcQ';
const result3 = parseYouTubeUrl(url3);
assert(result3.isValid === true, 'Debe parsear URL de embed');
assertEquals(result3.videoId, 'dQw4w9WgXcQ', 'Debe extraer video ID de embed');

const url4 = 'https://vimeo.com/123456';
const result4 = parseYouTubeUrl(url4);
assert(result4.isValid === false, 'Debe rechazar URL no válida');
assertEquals(result4.videoId, null, 'Debe retornar null para URL inválida');

console.log();

// Test 2: isValidYouTubeUrl
console.log('📝 Test 2: isValidYouTubeUrl');
assert(isValidYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ') === true, 'Debe validar URL estándar');
assert(isValidYouTubeUrl('https://youtu.be/dQw4w9WgXcQ') === true, 'Debe validar URL corta');
assert(isValidYouTubeUrl('https://vimeo.com/123456') === false, 'Debe rechazar URL no YouTube');
assert(isValidYouTubeUrl('') === false, 'Debe rechazar string vacío');

console.log();

// Test 3: extractVideoId
console.log('📝 Test 3: extractVideoId');
assertEquals(extractVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ', 'Debe extraer ID de URL estándar');
assertEquals(extractVideoId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ', 'Debe extraer ID de URL corta');
assertEquals(extractVideoId('https://vimeo.com/123456'), null, 'Debe retornar null para URL inválida');

console.log();

// Test 4: getYouTubeEmbedUrl
console.log('📝 Test 4: getYouTubeEmbedUrl');
const embedUrl1 = getYouTubeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
assertContains(embedUrl1, 'https://www.youtube.com/embed/dQw4w9WgXcQ', 'Debe generar URL de embed');
assertContains(embedUrl1, 'autoplay=1', 'Debe incluir autoplay');
assertContains(embedUrl1, 'mute=1', 'Debe incluir mute');
assertContains(embedUrl1, 'loop=1', 'Debe incluir loop');
assertContains(embedUrl1, 'playlist=dQw4w9WgXcQ', 'Debe incluir playlist para loop');
assertContains(embedUrl1, 'controls=0', 'Debe incluir controls=0');
assertContains(embedUrl1, 'rel=0', 'Debe incluir rel=0');

const embedUrl2 = getYouTubeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ', {
  autoplay: false,
  controls: true
});
assert(embedUrl2 !== null && !embedUrl2.includes('autoplay=1'), 'Debe respetar autoplay=false');
assertContains(embedUrl2, 'controls=1', 'Debe respetar controls=true');

const embedUrl3 = getYouTubeEmbedUrl('https://vimeo.com/123456');
assertEquals(embedUrl3, null, 'Debe retornar null para URL inválida');

console.log();

// Test 5: getYouTubeThumbnail
console.log('📝 Test 5: getYouTubeThumbnail');
const thumb1 = getYouTubeThumbnail('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
assertEquals(thumb1, 'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg', 'Debe generar URL de thumbnail con calidad por defecto');

const thumb2 = getYouTubeThumbnail('https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'maxres');
assertContains(thumb2, 'maxresdefault.jpg', 'Debe generar thumbnail con calidad maxres');

const thumb3 = getYouTubeThumbnail('https://vimeo.com/123456');
assertEquals(thumb3, null, 'Debe retornar null para URL inválida');

console.log();

// Test 6: isValidVideoId
console.log('📝 Test 6: isValidVideoId');
assert(isValidVideoId('dQw4w9WgXcQ') === true, 'Debe validar video ID correcto');
assert(isValidVideoId('YoHD9XEInc0') === true, 'Debe validar otro video ID correcto');
assert(isValidVideoId('_-123456789') === true, 'Debe validar video ID con guiones y guiones bajos');
assert(isValidVideoId('short') === false, 'Debe rechazar video ID muy corto');
assert(isValidVideoId('toolongvideoid123') === false, 'Debe rechazar video ID muy largo');
assert(isValidVideoId('invalid@char') === false, 'Debe rechazar video ID con caracteres inválidos');
assert(isValidVideoId('') === false, 'Debe rechazar string vacío');

console.log();

// Test 7: Edge cases
console.log('📝 Test 7: Edge cases');
const url5 = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&feature=share';
const result5 = parseYouTubeUrl(url5);
assert(result5.isValid === true, 'Debe manejar URLs con parámetros adicionales');
assertEquals(result5.videoId, 'dQw4w9WgXcQ', 'Debe extraer video ID con parámetros adicionales');

const url6 = 'youtube.com/watch?v=dQw4w9WgXcQ';
const result6 = parseYouTubeUrl(url6);
assert(result6.isValid === true, 'Debe manejar URLs sin protocolo');

const url7 = 'https://www.youtube.com/watch?v=_-123456789';
const result7 = parseYouTubeUrl(url7);
assert(result7.isValid === true, 'Debe manejar video IDs con guiones y guiones bajos');
assertEquals(result7.videoId, '_-123456789', 'Debe extraer video ID con caracteres especiales');

console.log();

// Resumen
console.log('═'.repeat(60));
console.log(`\n📊 Resumen de pruebas:`);
console.log(`   ✅ Pruebas exitosas: ${passedTests}`);
console.log(`   ❌ Pruebas fallidas: ${failedTests}`);
console.log(`   📈 Total: ${passedTests + failedTests}`);
console.log(`   🎯 Tasa de éxito: ${((passedTests / (passedTests + failedTests)) * 100).toFixed(2)}%`);

if (failedTests === 0) {
  console.log('\n🎉 ¡Todas las pruebas pasaron exitosamente!');
  process.exit(0);
} else {
  console.log(`\n⚠️  ${failedTests} prueba(s) fallaron`);
  process.exit(1);
}
