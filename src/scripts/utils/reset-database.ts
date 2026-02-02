/**
 * Script para resetear completamente la base de datos
 * 
 * ADVERTENCIA: Este script eliminará TODOS los datos existentes
 * 
 * Pasos:
 * 1. Elimina el archivo de base de datos
 * 2. Recrea todas las tablas
 * 3. Ejecuta el seed completo
 * 4. Ejecuta la migración de visualizaciones
 * 5. Verifica que todo esté correcto
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { database } from '../../config/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function resetDatabase() {
  console.log('🔄 RESETEO COMPLETO DE BASE DE DATOS');
  console.log('═══════════════════════════════════════════════════════════════\n');
  console.log('⚠️  ADVERTENCIA: Esto eliminará TODOS los datos existentes\n');
  
  try {
    // Paso 1: Cerrar cualquier conexión existente
    console.log('1️⃣ Cerrando conexiones existentes...');
    try {
      await database.closeConnection();
    } catch (e) {
      // Ignorar errores si no hay conexión
    }
    console.log('✅ Conexiones cerradas\n');
    
    // Paso 2: Eliminar archivo de base de datos
    console.log('2️⃣ Eliminando archivo de base de datos...');
    const dbPath = path.join(__dirname, '../../database.sqlite');
    
    if (fs.existsSync(dbPath)) {
      fs.unlinkSync(dbPath);
      console.log('✅ Base de datos eliminada\n');
    } else {
      console.log('ℹ️  No había base de datos existente\n');
    }
    
    // Paso 3: Recrear tablas
    console.log('3️⃣ Recreando tablas...');
    await database.testConnection();
    await database.syncDatabase({ force: true });
    console.log('✅ Tablas creadas\n');
    
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('✅ Base de datos reseteada exitosamente');
    console.log('═══════════════════════════════════════════════════════════════\n');
    
    console.log('📝 PRÓXIMOS PASOS:');
    console.log('');
    console.log('1. Ejecuta el seed para poblar la base de datos:');
    console.log('   npm run seed');
    console.log('');
    console.log('2. Ejecuta la migración de visualizaciones:');
    console.log('   npm run migrate:visualizaciones');
    console.log('');
    console.log('3. Verifica el sistema:');
    console.log('   npm run verify:premium');
    console.log('');
    
  } catch (error) {
    console.error('❌ Error:', error);
    throw error;
  } finally {
    await database.closeConnection();
  }
}

// Ejecutar
resetDatabase()
  .then(() => {
    console.log('🎉 Reseteo completado');
    process.exit(0);
  })
  .catch((err) => {
    console.error('💥 Reseteo fallido:', err);
    process.exit(1);
  });
