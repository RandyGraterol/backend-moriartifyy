const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./database.sqlite');

console.log('📊 Consultando planes en la base de datos...\n');

db.all('SELECT id, nombre, precio, contenido_premium, nivel, max_visualizaciones FROM planes', [], (err, rows) => {
  if (err) {
    console.error('❌ Error:', err);
    return;
  }
  
  console.log('Planes encontrados:');
  console.log('═══════════════════════════════════════════════════════════════');
  rows.forEach(row => {
    console.log(`ID: ${row.id}`);
    console.log(`Nombre: ${row.nombre}`);
    console.log(`Precio: $${row.precio}`);
    console.log(`Contenido Premium: ${row.contenido_premium ? 'Sí' : 'No'}`);
    console.log(`Nivel: ${row.nivel}`);
    console.log(`Max Visualizaciones: ${row.max_visualizaciones === 0 ? 'Ilimitado' : row.max_visualizaciones}`);
    console.log('───────────────────────────────────────────────────────────────');
  });
  
  db.close();
});
