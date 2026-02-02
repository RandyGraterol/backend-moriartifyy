/**
 * Script de prueba para el sistema de visualizaciones
 * 
 * Este script verifica que el sistema de control de visualizaciones
 * funcione correctamente.
 */

import { database } from '../../config/database.js';
import { PlanAccessService } from '../../services/planAccess.service.js';
import { Usuario, Plan, Suscripcion, Visualizacion } from '../../models/index.js';

async function testVisualizationSystem() {
  console.log('🧪 Iniciando pruebas del sistema de visualizaciones\n');
  
  try {
    await database.testConnection();
    
    // 1. Verificar que la columna max_visualizaciones existe
    console.log('1️⃣ Verificando estructura de base de datos...');
    const sequelize = database.getSequelize();
    const [results] = await sequelize.query(`PRAGMA table_info(planes);`) as any[];
    const columnExists = results.some((col: any) => col.name === 'max_visualizaciones');
    
    if (!columnExists) {
      console.error('❌ La columna max_visualizaciones no existe en la tabla planes');
      console.log('   Ejecuta la migración: npm run migrate:visualizaciones');
      return;
    }
    console.log('✅ Columna max_visualizaciones existe\n');
    
    // 2. Verificar planes y sus límites
    console.log('2️⃣ Verificando límites de planes...');
    const planes = await Plan.findAll();
    console.log('Planes configurados:');
    planes.forEach((plan: any) => {
      const limite = plan.max_visualizaciones === 0 ? 'Ilimitado' : plan.max_visualizaciones;
      console.log(`   - ${plan.nombre}: ${limite} visualizaciones/mes`);
    });
    console.log('');
    
    // 3. Buscar un usuario de prueba
    console.log('3️⃣ Buscando usuario de prueba...');
    const usuario = await Usuario.findOne({
      where: { tipo_user: 'user' }
    });
    
    if (!usuario) {
      console.log('⚠️  No hay usuarios de prueba disponibles');
      return;
    }
    console.log(`✅ Usuario encontrado: ${usuario.nombre} (ID: ${usuario.id})\n`);
    
    // 4. Verificar plan del usuario
    console.log('4️⃣ Verificando plan del usuario...');
    const planAccess = await PlanAccessService.getUserPlanAccess(usuario.id);
    console.log(`   Plan: ${planAccess.plan?.nombre || 'Sin plan'}`);
    console.log(`   Límite: ${planAccess.plan?.max_visualizaciones === 0 ? 'Ilimitado' : planAccess.plan?.max_visualizaciones}`);
    console.log('');
    
    // 5. Contar visualizaciones actuales
    console.log('5️⃣ Contando visualizaciones del mes...');
    const count = await PlanAccessService.getMonthlyVisualizationCount(usuario.id);
    console.log(`   Visualizaciones este mes: ${count}`);
    console.log('');
    
    // 6. Verificar si puede ver contenido
    console.log('6️⃣ Verificando si puede ver contenido...');
    const canWatch = await PlanAccessService.canWatch(usuario.id);
    if (canWatch.allowed) {
      console.log(`✅ Puede ver contenido`);
      console.log(`   Visualizaciones disponibles: ${canWatch.max === 0 ? 'Ilimitadas' : (canWatch.max! - canWatch.current!)}`);
    } else {
      console.log(`❌ No puede ver contenido`);
      console.log(`   Razón: ${canWatch.reason}`);
    }
    console.log('');
    
    // 7. Obtener estadísticas de uso
    console.log('7️⃣ Obteniendo estadísticas de uso...');
    const stats = await PlanAccessService.getUsageStats(usuario.id);
    console.log('   Estadísticas:');
    console.log(`   - Sesiones: ${stats.sesiones.actual}/${stats.sesiones.maximo === -1 ? 'Ilimitadas' : stats.sesiones.maximo}`);
    console.log(`   - Visualizaciones: ${stats.visualizaciones.actual}/${stats.visualizaciones.maximo === 0 ? 'Ilimitadas' : stats.visualizaciones.maximo}`);
    console.log(`   - Descargas: ${stats.descargas.actual}/${stats.descargas.maximo === -1 ? 'Ilimitadas' : stats.descargas.maximo}`);
    console.log('');
    
    // 8. Simular registro de visualización (solo si puede ver)
    if (canWatch.allowed) {
      console.log('8️⃣ Simulando registro de visualización...');
      const success = await PlanAccessService.registerVisualization(
        usuario.id,
        1, // ID de contenido ficticio
        'pelicula',
        0
      );
      
      if (success) {
        console.log('✅ Visualización registrada exitosamente');
        
        // Verificar nuevo conteo
        const newCount = await PlanAccessService.getMonthlyVisualizationCount(usuario.id);
        console.log(`   Nuevo conteo: ${newCount}`);
      } else {
        console.log('❌ Error al registrar visualización');
      }
    } else {
      console.log('8️⃣ Saltando registro (usuario bloqueado)');
    }
    console.log('');
    
    // 9. Resumen final
    console.log('📊 RESUMEN');
    console.log('═══════════════════════════════════════');
    console.log(`Usuario: ${usuario.nombre}`);
    console.log(`Plan: ${planAccess.plan?.nombre || 'Sin plan'}`);
    console.log(`Límite mensual: ${planAccess.plan?.max_visualizaciones === 0 ? 'Ilimitado' : planAccess.plan?.max_visualizaciones}`);
    console.log(`Visualizaciones usadas: ${count}`);
    console.log(`Estado: ${canWatch.allowed ? '✅ Puede ver contenido' : '❌ Bloqueado'}`);
    console.log('═══════════════════════════════════════\n');
    
    console.log('✅ Pruebas completadas exitosamente');
    
  } catch (error) {
    console.error('❌ Error en las pruebas:', error);
  } finally {
    await database.closeConnection();
  }
}

// Ejecutar si se llama directamente
testVisualizationSystem()
  .then(() => {
    console.log('\n🎉 Script finalizado');
    process.exit(0);
  })
  .catch((err) => {
    console.error('\n💥 Script fallido:', err);
    process.exit(1);
  });

