/**
 * Script de migración para agregar campos de pago a la tabla suscripciones
 * Ejecutar con: npx ts-node --esm src/scripts/migratePaymentFields.ts
 */

import { database } from '../../config/database.js';

async function migratePaymentFields() {
  console.log('🔄 Iniciando migración de campos de pago...\n');

  try {
    // Conectar a la base de datos
    if (!await database.testConnection()) {
      throw new Error('No se pudo conectar a la base de datos');
    }

    const sequelize = database.getSequelize();

    // Lista de columnas a agregar
    const columns = [
      { name: 'metodo_pago', sql: `ALTER TABLE suscripciones ADD COLUMN metodo_pago VARCHAR(50);` },
      { name: 'comprobante', sql: `ALTER TABLE suscripciones ADD COLUMN comprobante VARCHAR(255);` },
      { name: 'monto', sql: `ALTER TABLE suscripciones ADD COLUMN monto DECIMAL(10,2);` },
      { name: 'referencia_pago', sql: `ALTER TABLE suscripciones ADD COLUMN referencia_pago VARCHAR(100);` },
      { name: 'estado_pago', sql: `ALTER TABLE suscripciones ADD COLUMN estado_pago VARCHAR(20) DEFAULT 'pendiente';` },
      { name: 'notas_admin', sql: `ALTER TABLE suscripciones ADD COLUMN notas_admin TEXT;` },
      { name: 'fecha_pago', sql: `ALTER TABLE suscripciones ADD COLUMN fecha_pago DATETIME;` },
    ];

    for (const column of columns) {
      try {
        await sequelize.query(column.sql);
        console.log(`✅ Columna '${column.name}' agregada exitosamente`);
      } catch (error: any) {
        if (error.message.includes('duplicate column name')) {
          console.log(`⏭️  Columna '${column.name}' ya existe, saltando...`);
        } else {
          console.error(`❌ Error al agregar columna '${column.name}':`, error.message);
        }
      }
    }

    // Actualizar registros existentes con estado_pago = 'aprobado' si tienen status = true
    try {
      await sequelize.query(`
        UPDATE suscripciones 
        SET estado_pago = 'aprobado' 
        WHERE status = 1 AND (estado_pago IS NULL OR estado_pago = 'pendiente');
      `);
      console.log('\n✅ Registros existentes actualizados con estado_pago = aprobado');
    } catch (error: any) {
      console.log('⚠️  No se pudieron actualizar registros existentes:', error.message);
    }

    console.log('\n🎉 Migración completada exitosamente!');
    
    await database.closeConnection();
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Error en la migración:', error);
    process.exit(1);
  }
}

migratePaymentFields();
