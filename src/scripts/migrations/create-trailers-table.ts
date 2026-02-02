/**
 * Migración: Crear tabla trailers
 * 
 * Este script crea la tabla trailers para gestionar los trailers de YouTube
 * que se muestran en el hero header del landing page.
 * 
 * La tabla trailers es completamente independiente y no tiene relaciones
 * con otras tablas. Contiene toda la información necesaria para mostrar
 * trailers en el carrusel del hero header.
 */

import { database } from '../../config/database.js';

async function migrate() {
  console.log('🚀 Iniciando migración: create-trailers-table');
  
  try {
    await database.testConnection();
    
    const sequelize = database.getSequelize();
    
    // Verificar si la tabla ya existe
    const [tables] = await sequelize.query(`
      SELECT name FROM sqlite_master 
      WHERE type='table' AND name='trailers';
    `) as any[];
    
    if (tables.length > 0) {
      console.log('ℹ️  La tabla trailers ya existe, saltando migración');
      return;
    }
    
    // Crear la tabla trailers
    await sequelize.query(`
      CREATE TABLE trailers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        titulo VARCHAR(200) NOT NULL,
        descripcion TEXT,
        portada VARCHAR(255) NOT NULL,
        trailer_url VARCHAR(500) NOT NULL,
        categoria VARCHAR(100),
        anio INTEGER,
        duracion VARCHAR(50),
        puntuacion REAL CHECK(puntuacion >= 0 AND puntuacion <= 5),
        is_featured BOOLEAN NOT NULL DEFAULT 1,
        featured_order INTEGER NOT NULL,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);
    
    console.log('✅ Tabla trailers creada exitosamente');
    
    // Crear índice para consultas de featured content
    await sequelize.query(`
      CREATE INDEX idx_featured_order 
      ON trailers(is_featured, featured_order);
    `);
    
    console.log('✅ Índice idx_featured_order creado exitosamente');
    
    console.log('📊 Estructura de la tabla trailers:');
    console.log('   - id: INTEGER PRIMARY KEY AUTOINCREMENT');
    console.log('   - titulo: VARCHAR(200) NOT NULL');
    console.log('   - descripcion: TEXT');
    console.log('   - portada: VARCHAR(255) NOT NULL');
    console.log('   - trailer_url: VARCHAR(500) NOT NULL');
    console.log('   - categoria: VARCHAR(100)');
    console.log('   - anio: INTEGER');
    console.log('   - duracion: VARCHAR(50)');
    console.log('   - puntuacion: REAL (0-5)');
    console.log('   - is_featured: BOOLEAN DEFAULT 1');
    console.log('   - featured_order: INTEGER NOT NULL');
    console.log('   - createdAt: DATETIME');
    console.log('   - updatedAt: DATETIME');
    
  } catch (error) {
    console.error('❌ Error en migración:', error);
    throw error;
  } finally {
    await database.closeConnection();
  }
}

/**
 * Función para revertir la migración (rollback)
 */
async function rollback() {
  console.log('🔄 Iniciando rollback: create-trailers-table');
  
  try {
    await database.testConnection();
    
    const sequelize = database.getSequelize();
    
    // Eliminar índice
    await sequelize.query(`DROP INDEX IF EXISTS idx_featured_order;`);
    console.log('✅ Índice idx_featured_order eliminado');
    
    // Eliminar tabla
    await sequelize.query(`DROP TABLE IF EXISTS trailers;`);
    console.log('✅ Tabla trailers eliminada');
    
  } catch (error) {
    console.error('❌ Error en rollback:', error);
    throw error;
  } finally {
    await database.closeConnection();
  }
}

// Ejecutar según el argumento
const command = process.argv[2];

if (command === 'rollback') {
  rollback()
    .then(() => {
      console.log('🎉 Rollback completado');
      process.exit(0);
    })
    .catch((err) => {
      console.error('💥 Rollback fallido:', err);
      process.exit(1);
    });
} else {
  migrate()
    .then(() => {
      console.log('🎉 Migración completada');
      process.exit(0);
    })
    .catch((err) => {
      console.error('💥 Migración fallida:', err);
      process.exit(1);
    });
}
