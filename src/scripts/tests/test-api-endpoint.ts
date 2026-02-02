/**
 * Script para probar el endpoint público de trailers destacados
 * 
 * Este script hace una petición HTTP al endpoint GET /api/trailers/featured
 * para verificar que el servidor responde correctamente.
 */

import 'reflect-metadata';

async function testEndpoint() {
  try {
    console.log('🧪 Probando endpoint GET /api/trailers/featured\n');

    const response = await fetch('http://localhost:3000/api/trailers/featured?limit=5');
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    console.log('✅ Respuesta exitosa del servidor\n');
    console.log('📊 Datos recibidos:');
    console.log(`   - Success: ${data.success}`);
    console.log(`   - Trailers: ${data.data?.length || 0}\n`);

    if (data.data && data.data.length > 0) {
      console.log('🎬 Primeros trailers:');
      data.data.slice(0, 3).forEach((trailer: any, index: number) => {
        console.log(`\n   ${index + 1}. ${trailer.titulo} (${trailer.anio})`);
        console.log(`      Categoría: ${trailer.categoria}`);
        console.log(`      Orden: ${trailer.featured_order}`);
        console.log(`      URL: ${trailer.trailer_url.substring(0, 50)}...`);
      });
    }

    console.log('\n✅ Endpoint funcionando correctamente!');

  } catch (error: any) {
    if (error.code === 'ECONNREFUSED') {
      console.error('❌ Error: No se pudo conectar al servidor');
      console.error('   Asegúrate de que el servidor esté corriendo en http://localhost:3000');
      console.error('   Ejecuta: npm run dev');
    } else {
      console.error('❌ Error al probar endpoint:', error.message);
    }
    process.exit(1);
  }
}

testEndpoint();
