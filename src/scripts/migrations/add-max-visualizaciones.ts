/**
 * Migración: Agregar campo max_visualizaciones a la tabla planes
 * 
 * Este script agrega la columna max_visualizaciones para controlar
 * el límite mensual de reproducciones por plan.
 */

import { database } from '../../config/database.js';

async function migrate() {
  console.log('🚀 Iniciando migración: add-max-visualizaciones');
  
  try {
    await database.testConnection();
    
    const sequelize = database.getSequelize();
    
    // Verificar si la columna ya existe
    const [results] = await sequelize.query(`PRAGMA table_info(planes);`) as any[];
    const columnExists = results.some((col: any) => col.name === 'max_visualizaciones');
    
    if (columnExists) {//RANDY TU PAPA
      console.log('ℹ️  La columna max_visualizaciones ya existe, saltando migración');
      return; 
    }
    
    // Agregar la columna
    await sequelize.query(`
      ALTER TABLE planes 
      ADD COLUMN max_visualizaciones INTEGER NOT NULL DEFAULT 0;
    `);
    
    console.log('✅ Columna max_visualizaciones agregada exitosamente');
    
    // Actualizar planes existentes con valores por defecto según nivel
    await sequelize.query(`
      UPDATE planes SET max_visualizaciones = 
        CASE 
          WHEN nivel = 0 THEN 10    -- Plan Gratis: 10 visualizaciones/mes
          WHEN nivel = 1 THEN 50    -- Plan Básico: 50 visualizaciones/mes
          WHEN nivel = 2 THEN 100   -- Plan Estándar: 100 visualizaciones/mes
          WHEN nivel = 3 THEN 0     -- Plan Premium: ilimitado
          ELSE 0
        END
      WHERE max_visualizaciones = 0;
    `);
    
    console.log('✅ Valores por defecto asignados a planes existentes');
    
  } catch (error) {
    console.error('❌ Error en migración:', error);
    throw error;
  } finally {
    await database.closeConnection();
  }
}

// Ejecutar si se llama directamente
migrate()
  .then(() => {
    console.log('🎉 Migración completada');
    process.exit(0);
  })
  .catch((err) => {
    console.error('💥 Migración fallida:', err);
    process.exit(1);
  });
