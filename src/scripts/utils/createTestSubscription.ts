/**
 * Script para crear una suscripción de prueba
 * Ejecutar con: npx ts-node --esm src/scripts/createTestSubscription.ts
 */

import { database } from '../../config/database.js';
import { Suscripcion } from '../../models/index.js';

async function createTestSubscription() {
  try {
    // Inicializar la base de datos
    await database.testConnection();
    console.log('✅ Conexión a la base de datos establecida');

    // Crear suscripción para usuario Juan (ID 3) con plan Estándar (ID 3)
    const fechaInicio = new Date();
    const fechaFin = new Date();
    fechaFin.setDate(fechaFin.getDate() + 30); // 30 días desde hoy

    const suscripcion = await Suscripcion.create({
      titulo: 'Suscripción Estándar - Juan Pérez',
      usuario_id: 3,
      plan_id: 3, // Plan Estándar
      fecha_inicio: fechaInicio,
      fecha_fin: fechaFin,
      status: true,
      estado_pago: 'aprobado',
      metodo_pago: 'transferencia',
      monto: 9.99,
      referencia_pago: 'TEST-001',
      fecha_pago: fechaInicio
    });

    console.log('✅ Suscripción creada exitosamente:');
    console.log(`   Usuario ID: ${suscripcion.usuario_id}`);
    console.log(`   Plan ID: ${suscripcion.plan_id}`);
    console.log(`   Fecha inicio: ${suscripcion.fecha_inicio}`);
    console.log(`   Fecha fin: ${suscripcion.fecha_fin}`);
    console.log(`   Estado: ${suscripcion.estado_pago}`);

    process.exit(0);
  } catch (error) {
    console.error('❌ Error creando suscripción:', error);
    process.exit(1);
  }
}

createTestSubscription();
