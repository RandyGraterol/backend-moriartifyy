/**
 * Script para limpiar tablas de backup creadas por Sequelize alter
 */

import { database } from '../../config/database.js';

async function cleanupBackupTables() {
  console.log('🧹 Limpiando tablas de backup...\n');

  try {
    if (!await database.testConnection()) {
      throw new Error('No se pudo conectar a la base de datos');
    }

    const sequelize = database.getSequelize();

    // Obtener lista de tablas
    const [tables] = await sequelize.query(`SELECT name FROM sqlite_master WHERE type='table' AND name LIKE '%_backup%';`);
    
    console.log('Tablas de backup encontradas:', tables);

    for (const table of tables as any[]) {
      try {
        await sequelize.query(`DROP TABLE IF EXISTS "${table.name}";`);
        console.log(`✅ Tabla ${table.name} eliminada`);
      } catch (error: any) {
        console.error(`❌ Error al eliminar ${table.name}:`, error.message);
      }
    }

    console.log('\n🎉 Limpieza completada!');
    
    await database.closeConnection();
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Error:', error);
    process.exit(1);
  }
}

cleanupBackupTables();
