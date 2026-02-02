/**
 * Script para probar el acceso a contenido premium
 * Simula una petición autenticada de un usuario con plan de pago
 */

import { database } from '../../config/database.js';
import { setupRelations } from '../../models/index.js';
import { Usuario, Pelicula } from '../../models/index.js';
import { PlanAccessService } from '../../services/planAccess.service.js';
import { addAccessInfoToContent } from '../../middlewares/planAccess.middleware.js';

async function testPremiumAccess() {
  try {
    console.log('🔍 Iniciando prueba de acceso a contenido premium...\n');

    // Conectar a la base de datos
    const sequelize = database.getSequelize();
    await sequelize.authenticate();
    await setupRelations();

    // 1. Obtener usuario con plan Estándar
    const usuario = await Usuario.findOne({
      where: { correo: 'estandar@test.com' }
    });

    if (!usuario) {
      console.error('❌ Usuario estandar@test.com no encontrado');
      return;
    }

    console.log(`✅ Usuario encontrado: ${usuario.correo} (ID: ${usuario.id})`);

    // 2. Obtener información del plan del usuario
    const planAccess = await PlanAccessService.getUserPlanAccess(usuario.id);
    console.log('\n📋 Información del plan:');
    console.log(`   - Plan: ${planAccess.plan?.nombre}`);
    console.log(`   - Es plan de pago: ${planAccess.plan?.es_plan_pago}`);
    console.log(`   - Tiene suscripción activa: ${planAccess.hasActiveSubscription}`);
    console.log(`   - Acceso a premium: ${planAccess.plan?.contenido_premium}`);

    // 3. Verificar acceso a contenido premium
    const canAccessPremium = await PlanAccessService.canAccessPremium(usuario.id);
    console.log(`\n🔓 ¿Puede acceder a contenido premium? ${canAccessPremium ? '✅ SÍ' : '❌ NO'}`);

    // 4. Obtener una película premium
    const peliculaPremium = await Pelicula.findOne({
      where: { es_premium: true }
    });

    if (!peliculaPremium) {
      console.error('\n❌ No se encontró ninguna película premium');
      return;
    }

    console.log(`\n🎬 Película premium de prueba: "${peliculaPremium.titulo}"`);

    // 5. Simular la lógica del controlador
    const peliculaData = peliculaPremium.toJSON() as any;
    const peliculaWithAccess = addAccessInfoToContent(peliculaData, planAccess);

    console.log('\n🎯 Resultado del control de acceso:');
    console.log(`   - Permitido: ${peliculaWithAccess.acceso.permitido ? '✅ SÍ' : '❌ NO'}`);
    console.log(`   - Bloqueado: ${peliculaWithAccess.acceso.bloqueado ? '❌ SÍ' : '✅ NO'}`);
    console.log(`   - Razón: ${peliculaWithAccess.acceso.razon || 'N/A'}`);
    console.log(`   - Plan requerido: ${peliculaWithAccess.acceso.plan_requerido || 'N/A'}`);

    // 6. Verificar el resultado esperado
    console.log('\n📊 Verificación:');
    if (peliculaWithAccess.acceso.permitido && !peliculaWithAccess.acceso.bloqueado) {
      console.log('✅ ¡CORRECTO! El usuario con plan Estándar PUEDE acceder al contenido premium');
    } else {
      console.log('❌ ¡ERROR! El usuario con plan Estándar NO puede acceder al contenido premium');
      console.log('   Esto es incorrecto - cualquier plan de pago debe tener acceso');
    }

    // 7. Probar con usuario sin plan
    console.log('\n\n🔍 Probando con usuario sin plan de pago...');
    const usuarioGratis = await Usuario.findOne({
      where: { correo: 'gratis@test.com' }
    });

    if (usuarioGratis) {
      const planAccessGratis = await PlanAccessService.getUserPlanAccess(usuarioGratis.id);
      const peliculaWithAccessGratis = addAccessInfoToContent(peliculaData, planAccessGratis);
      
      console.log(`\n✅ Usuario: ${usuarioGratis.correo}`);
      console.log(`   - Plan: ${planAccessGratis.plan?.nombre}`);
      console.log(`   - Permitido: ${peliculaWithAccessGratis.acceso.permitido ? '✅ SÍ' : '❌ NO'}`);
      console.log(`   - Bloqueado: ${peliculaWithAccessGratis.acceso.bloqueado ? '❌ SÍ' : '✅ NO'}`);
      
      if (!peliculaWithAccessGratis.acceso.permitido && peliculaWithAccessGratis.acceso.bloqueado) {
        console.log('✅ ¡CORRECTO! El usuario sin plan NO puede acceder al contenido premium');
      } else {
        console.log('❌ ¡ERROR! El usuario sin plan PUEDE acceder al contenido premium');
      }
    }

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    const sequelize = database.getSequelize();
    await sequelize.close();
    console.log('\n🔌 Conexión cerrada');
  }
}

testPremiumAccess();
