/**
 * Script de verificación: Tabla trailers
 * 
 * Verifica que la tabla trailers se haya creado correctamente
 * con todas las columnas e índices necesarios.
 */

import { database } from '../../config/database.js';

async function verify() {
  console.log('🔍 Verificando tabla trailers...\n');
  
  try {
    await database.testConnection();
    
    const sequelize = database.getSequelize();
    
    // Verificar que la tabla existe
    const [tables] = await sequelize.query(`
      SELECT name FROM sqlite_master 
      WHERE type='table' AND name='trailers';
    `) as any[];
    
    if (tables.length === 0) {
      console.log('❌ La tabla trailers NO existe');
      return;
    }
    
    console.log('✅ La tabla trailers existe\n');
    
    // Obtener información de las columnas
    const [columns] = await sequelize.query(`PRAGMA table_info(trailers);`) as any[];
    
    console.log('📋 Columnas de la tabla trailers:');
    console.log('─'.repeat(80));
    columns.forEach((col: any) => {
      const nullable = col.notnull === 0 ? 'NULL' : 'NOT NULL';
      const defaultVal = col.dflt_value ? ` DEFAULT ${col.dflt_value}` : '';
      console.log(`  ${col.cid}. ${col.name.padEnd(20)} ${col.type.padEnd(15)} ${nullable}${defaultVal}`);
    });
    console.log('─'.repeat(80));
    console.log(`  Total: ${columns.length} columnas\n`);
    
    // Verificar índices
    const [indexes] = await sequelize.query(`PRAGMA index_list(trailers);`) as any[];
    
    console.log('🔑 Índices de la tabla trailers:');
    console.log('─'.repeat(80));
    if (indexes.length === 0) {
      console.log('  (ninguno)');
    } else {
      indexes.forEach((idx: any) => {
        console.log(`  - ${idx.name} (unique: ${idx.unique === 1 ? 'YES' : 'NO'})`);
      });
    }
    console.log('─'.repeat(80));
    console.log(`  Total: ${indexes.length} índices\n`);
    
    // Contar registros
    const [count] = await sequelize.query(`SELECT COUNT(*) as total FROM trailers;`) as any[];
    console.log(`📊 Registros en la tabla: ${count[0].total}\n`);
    
    console.log('✅ Verificación completada exitosamente');
    
  } catch (error) {
    console.error('❌ Error en verificación:', error);
    throw error;
  } finally {
    await database.closeConnection();
  }
}

verify()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('💥 Verificación fallida:', err);
    process.exit(1);
  });
