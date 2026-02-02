/**
 * Script de prueba: Modelo Trailer
 * 
 * Verifica que el modelo Trailer funcione correctamente:
 * - Crear trailer
 * - Leer trailer
 * - Actualizar trailer
 * - Validaciones
 */

import { database } from '../../config/database.js';
import { Trailer } from '../../models/trailer.model.js';

async function testTrailerModel() {
  console.log('🧪 Iniciando pruebas del modelo Trailer...\n');
  
  try {
    await database.testConnection();
    
    // Test 1: Crear un trailer
    console.log('📝 Test 1: Crear trailer');
    const trailer = await Trailer.create({
      titulo: 'Inception',
      descripcion: 'Un ladrón que roba secretos corporativos a través del uso de la tecnología de compartir sueños...',
      portada: 'https://example.com/inception-poster.jpg',
      trailer_url: 'https://www.youtube.com/watch?v=YoHD9XEInc0',
      categoria: 'Ciencia Ficción',
      anio: 2010,
      duracion: '2h 28m',
      puntuacion: 4.8,
      is_featured: true,
      featured_order: 1
    });
    
    console.log('✅ Trailer creado exitosamente');
    console.log(`   ID: ${trailer.id}`);
    console.log(`   Título: ${trailer.titulo}`);
    console.log(`   Año: ${trailer.anio}`);
    console.log(`   Puntuación: ${trailer.puntuacion}`);
    console.log(`   Featured: ${trailer.is_featured}`);
    console.log(`   Order: ${trailer.featured_order}\n`);
    
    // Test 2: Leer el trailer
    console.log('📖 Test 2: Leer trailer');
    const trailerLeido = await Trailer.findByPk(trailer.id);
    
    if (trailerLeido) {
      console.log('✅ Trailer leído exitosamente');
      console.log(`   Título: ${trailerLeido.titulo}`);
      console.log(`   Descripción: ${trailerLeido.descripcion?.substring(0, 50)}...`);
      console.log(`   Portada: ${trailerLeido.portada}`);
      console.log(`   Trailer URL: ${trailerLeido.trailer_url}\n`);
    } else {
      console.log('❌ No se pudo leer el trailer\n');
    }
    
    // Test 3: Actualizar el trailer
    console.log('✏️  Test 3: Actualizar trailer');
    await trailer.update({
      puntuacion: 4.9,
      featured_order: 2
    });
    
    console.log('✅ Trailer actualizado exitosamente');
    console.log(`   Nueva puntuación: ${trailer.puntuacion}`);
    console.log(`   Nuevo order: ${trailer.featured_order}\n`);
    
    // Test 4: Validación de puntuación (debe fallar)
    console.log('🔍 Test 4: Validación de puntuación (debe fallar)');
    try {
      await Trailer.create({
        titulo: 'Test Invalid',
        portada: 'https://example.com/test.jpg',
        trailer_url: 'https://www.youtube.com/watch?v=test',
        puntuacion: 6, // Inválido: debe ser <= 5
        featured_order: 1
      });
      console.log('❌ La validación NO funcionó (debería haber fallado)\n');
    } catch (error: any) {
      console.log('✅ Validación funcionó correctamente');
      console.log(`   Error esperado: ${error.errors?.[0]?.message || error.message}\n`);
    }
    
    // Test 5: Validación de campos requeridos (debe fallar)
    console.log('🔍 Test 5: Validación de campos requeridos (debe fallar)');
    try {
      await Trailer.create({
        titulo: '', // Inválido: no puede estar vacío
        portada: 'https://example.com/test.jpg',
        trailer_url: 'https://www.youtube.com/watch?v=test',
        featured_order: 1
      });
      console.log('❌ La validación NO funcionó (debería haber fallado)\n');
    } catch (error: any) {
      console.log('✅ Validación funcionó correctamente');
      console.log(`   Error esperado: ${error.errors?.[0]?.message || error.message}\n`);
    }
    
    // Test 6: Listar todos los trailers
    console.log('📋 Test 6: Listar todos los trailers');
    const trailers = await Trailer.findAll({
      order: [['featured_order', 'ASC']]
    });
    
    console.log(`✅ Se encontraron ${trailers.length} trailer(s)`);
    trailers.forEach((t: any, index: number) => {
      console.log(`   ${index + 1}. ${t.titulo} (Order: ${t.featured_order}, Featured: ${t.is_featured})`);
    });
    console.log();
    
    // Test 7: Filtrar trailers destacados
    console.log('⭐ Test 7: Filtrar trailers destacados');
    const featured = await Trailer.findAll({
      where: { is_featured: true },
      order: [['featured_order', 'ASC']]
    });
    
    console.log(`✅ Se encontraron ${featured.length} trailer(s) destacado(s)`);
    featured.forEach((t: any, index: number) => {
      console.log(`   ${index + 1}. ${t.titulo} (Order: ${t.featured_order})`);
    });
    console.log();
    
    // Test 8: Eliminar el trailer de prueba
    console.log('🗑️  Test 8: Eliminar trailer');
    await trailer.destroy();
    console.log('✅ Trailer eliminado exitosamente\n');
    
    // Verificar que se eliminó
    const trailerEliminado = await Trailer.findByPk(trailer.id);
    if (!trailerEliminado) {
      console.log('✅ Confirmado: El trailer ya no existe en la base de datos\n');
    }
    
    console.log('🎉 Todas las pruebas completadas exitosamente');
    
  } catch (error) {
    console.error('❌ Error en las pruebas:', error);
    throw error;
  } finally {
    await database.closeConnection();
  }
}

testTrailerModel()
  .then(() => {
    console.log('\n✅ Script de prueba finalizado');
    process.exit(0);
  })
  .catch((err) => {
    console.error('\n💥 Script de prueba fallido:', err);
    process.exit(1);
  });
