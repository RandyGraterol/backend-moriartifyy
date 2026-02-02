/**
 * Migración: Agregar campos de YouTube trailers a peliculas y series
 * 
 * Este script agrega las columnas necesarias para gestionar trailers de YouTube
 * y contenido destacado en el hero header del landing page:
 * - trailer_url: URL del trailer de YouTube
 * - is_featured: Si el contenido está destacado en el hero header
 * - featured_order: Orden de visualización en el carrusel (1-10)
 */

import { database } from '../../config/database.js';

async function migrate() {
  console.log('🚀 Iniciando migración: add-youtube-trailers');
  
  try {
    await database.testConnection();
    
    const sequelize = database.getSequelize();
    
    // ========================================
    // MIGRACIÓN PARA TABLA PELICULAS
    // ========================================
    console.log('\n📽️  Procesando tabla peliculas...');
    
    // Verificar columnas existentes en peliculas
    const [peliculasColumns] = await sequelize.query(`PRAGMA table_info(peliculas);`) as any[];
    const peliculasHasTrailerUrl = peliculasColumns.some((col: any) => col.name === 'trailer_url');
    const peliculasHasFeatured = peliculasColumns.some((col: any) => col.name === 'is_featured');
    const peliculasHasOrder = peliculasColumns.some((col: any) => col.name === 'featured_order');
    
    // Agregar trailer_url a peliculas
    if (!peliculasHasTrailerUrl) {
      await sequelize.query(`
        ALTER TABLE peliculas 
        ADD COLUMN trailer_url VARCHAR(500) NULL;
      `);
      console.log('  ✅ Columna trailer_url agregada a peliculas');
    } else {
      console.log('  ℹ️  Columna trailer_url ya existe en peliculas');
    }
    
    // Agregar is_featured a peliculas
    if (!peliculasHasFeatured) {
      await sequelize.query(`
        ALTER TABLE peliculas 
        ADD COLUMN is_featured BOOLEAN NOT NULL DEFAULT 0;
      `);
      console.log('  ✅ Columna is_featured agregada a peliculas');
    } else {
      console.log('  ℹ️  Columna is_featured ya existe en peliculas');
    }
    
    // Agregar featured_order a peliculas
    if (!peliculasHasOrder) {
      await sequelize.query(`
        ALTER TABLE peliculas 
        ADD COLUMN featured_order INTEGER NULL;
      `);
      console.log('  ✅ Columna featured_order agregada a peliculas');
    } else {
      console.log('  ℹ️  Columna featured_order ya existe en peliculas');
    }
    
    // ========================================
    // MIGRACIÓN PARA TABLA SERIES
    // ========================================
    console.log('\n📺 Procesando tabla series...');
    
    // Verificar columnas existentes en series
    const [seriesColumns] = await sequelize.query(`PRAGMA table_info(series);`) as any[];
    const seriesHasTrailerUrl = seriesColumns.some((col: any) => col.name === 'trailer_url');
    const seriesHasFeatured = seriesColumns.some((col: any) => col.name === 'is_featured');
    const seriesHasOrder = seriesColumns.some((col: any) => col.name === 'featured_order');
    
    // Agregar trailer_url a series
    if (!seriesHasTrailerUrl) {
      await sequelize.query(`
        ALTER TABLE series 
        ADD COLUMN trailer_url VARCHAR(500) NULL;
      `);
      console.log('  ✅ Columna trailer_url agregada a series');
    } else {
      console.log('  ℹ️  Columna trailer_url ya existe en series');
    }
    
    // Agregar is_featured a series
    if (!seriesHasFeatured) {
      await sequelize.query(`
        ALTER TABLE series 
        ADD COLUMN is_featured BOOLEAN NOT NULL DEFAULT 0;
      `);
      console.log('  ✅ Columna is_featured agregada a series');
    } else {
      console.log('  ℹ️  Columna is_featured ya existe en series');
    }
    
    // Agregar featured_order a series
    if (!seriesHasOrder) {
      await sequelize.query(`
        ALTER TABLE series 
        ADD COLUMN featured_order INTEGER NULL;
      `);
      console.log('  ✅ Columna featured_order agregada a series');
    } else {
      console.log('  ℹ️  Columna featured_order ya existe en series');
    }
    
    console.log('\n✅ Migración completada exitosamente');
    console.log('\n📊 Resumen:');
    console.log('  - trailer_url: URL del trailer de YouTube (VARCHAR 500, nullable)');
    console.log('  - is_featured: Contenido destacado en hero header (BOOLEAN, default false)');
    console.log('  - featured_order: Orden en carrusel (INTEGER, nullable, 1-10)');
    
  } catch (error) {
    console.error('\n❌ Error en migración:', error);
    throw error;
  } finally {
    await database.closeConnection();
  }
}

/**
 * Función para revertir la migración (rollback)
 * NOTA: SQLite no soporta DROP COLUMN directamente, 
 * por lo que el rollback requeriría recrear las tablas
 */
async function rollback() {
  console.log('⚠️  ADVERTENCIA: SQLite no soporta DROP COLUMN directamente');
  console.log('⚠️  Para revertir esta migración, necesitarías:');
  console.log('   1. Crear tablas temporales sin las nuevas columnas');
  console.log('   2. Copiar los datos');
  console.log('   3. Eliminar las tablas originales');
  console.log('   4. Renombrar las tablas temporales');
  console.log('\n⚠️  Se recomienda hacer backup de la base de datos antes de migrar');
}

// Ejecutar si se llama directamente
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  
  if (args.includes('--rollback')) {
    rollback()
      .then(() => process.exit(0))
      .catch((err) => {
        console.error('💥 Rollback fallido:', err);
        process.exit(1);
      });
  } else {
    migrate()
      .then(() => {
        console.log('\n🎉 Migración completada con éxito');
        process.exit(0);
      })
      .catch((err) => {
        console.error('\n💥 Migración fallida:', err);
        process.exit(1);
      });
  }
}

export { migrate, rollback };
