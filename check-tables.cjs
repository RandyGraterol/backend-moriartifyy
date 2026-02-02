const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.sqlite');

console.log('📊 Consultando tablas en la base de datos...\n');

db.all("SELECT name FROM sqlite_master WHERE type='table'", [], (err, rows) => {
  if (err) {
    console.error('❌ Error:', err);
    return;
  }
  
  console.log('Tablas encontradas:');
  console.log('═══════════════════════════════════════════════════════════════');
  rows.forEach(row => {
    console.log(`- ${row.name}`);
  });
  console.log('═══════════════════════════════════════════════════════════════\n');
  
  // Ahora verificar si hay contenido premium
  db.all("SELECT COUNT(*) as total, SUM(CASE WHEN es_premium = 1 THEN 1 ELSE 0 END) as premium FROM peliculas", [], (err2, rows2) => {
    if (!err2 && rows2) {
      console.log(`Películas: ${rows2[0].total} total, ${rows2[0].premium} premium`);
    }
    
    db.all("SELECT COUNT(*) as total, SUM(CASE WHEN es_premium = 1 THEN 1 ELSE 0 END) as premium FROM series", [], (err3, rows3) => {
      if (!err3 && rows3) {
        console.log(`Series: ${rows3[0].total} total, ${rows3[0].premium} premium`);
      }
      
      db.close();
    });
  });
});
