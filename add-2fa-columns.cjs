/**
 * Script de migración para agregar campos de 2FA a la tabla usuarios
 * Ejecutar con: node add-2fa-columns.cjs
 */

const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'src', 'config', 'base.db');

console.log('🔐 Iniciando migración de 2FA...');
console.log('📁 Base de datos:', dbPath);

try {
  const db = new Database(dbPath);
  
  // Verificar si las columnas ya existen
  const tableInfo = db.prepare("PRAGMA table_info(usuarios)").all();
  const columnNames = tableInfo.map(col => col.name);
  
  console.log('\n📋 Columnas actuales:', columnNames.join(', '));
  
  // Agregar columna two_factor_secret
  if (!columnNames.includes('two_factor_secret')) {
    db.exec(`ALTER TABLE usuarios ADD COLUMN two_factor_secret TEXT DEFAULT NULL`);
    console.log('✅ Columna two_factor_secret agregada');
  } else {
    console.log('⏭️  Columna two_factor_secret ya existe');
  }
  
  // Agregar columna two_factor_enabled
  if (!columnNames.includes('two_factor_enabled')) {
    db.exec(`ALTER TABLE usuarios ADD COLUMN two_factor_enabled INTEGER DEFAULT 0`);
    console.log('✅ Columna two_factor_enabled agregada');
  } else {
    console.log('⏭️  Columna two_factor_enabled ya existe');
  }
  
  // Agregar columna two_factor_backup_codes (JSON string)
  if (!columnNames.includes('two_factor_backup_codes')) {
    db.exec(`ALTER TABLE usuarios ADD COLUMN two_factor_backup_codes TEXT DEFAULT NULL`);
    console.log('✅ Columna two_factor_backup_codes agregada');
  } else {
    console.log('⏭️  Columna two_factor_backup_codes ya existe');
  }
  
  // Verificar las columnas después de la migración
  const updatedTableInfo = db.prepare("PRAGMA table_info(usuarios)").all();
  console.log('\n📋 Columnas después de migración:', updatedTableInfo.map(col => col.name).join(', '));
  
  db.close();
  console.log('\n🎉 Migración de 2FA completada exitosamente!');
  
} catch (error) {
  console.error('❌ Error en la migración:', error.message);
  process.exit(1);
}
