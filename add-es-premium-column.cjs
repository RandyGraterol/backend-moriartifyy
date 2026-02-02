const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'src', 'config', 'base.db');
const db = new Database(dbPath);

console.log('📊 Agregando columna es_premium a la tabla capitulos...\n');

try {
  // Verificar si la columna ya existe
  const columns = db.prepare("PRAGMA table_info(capitulos)").all();
  const hasColumn = columns.some(col => col.name === 'es_premium');
  
  if (hasColumn) {
    console.log('✅ La columna es_premium ya existe en la tabla capitulos');
  } else {
    // Agregar la columna
    db.exec("ALTER TABLE capitulos ADD COLUMN es_premium INTEGER DEFAULT 0");
    console.log('✅ Columna es_premium agregada exitosamente');
  }
  
  // Verificar también la tabla notificaciones
  const notifColumns = db.prepare("PRAGMA table_info(notificaciones)").all();
  if (notifColumns.length === 0) {
    console.log('\n📊 Creando tabla notificaciones...');
    db.exec(`
      CREATE TABLE IF NOT EXISTS notificaciones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        usuario_id INTEGER,
        tipo VARCHAR(20) NOT NULL DEFAULT 'sistema',
        titulo VARCHAR(200) NOT NULL,
        mensaje TEXT NOT NULL,
        contenido_id INTEGER,
        contenido_tipo VARCHAR(20),
        imagen VARCHAR(500),
        leida INTEGER NOT NULL DEFAULT 0,
        createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Tabla notificaciones creada exitosamente');
  } else {
    console.log('✅ La tabla notificaciones ya existe');
  }
  
} catch (error) {
  console.error('❌ Error:', error.message);
}

db.close();
console.log('\n✅ Proceso completado');
