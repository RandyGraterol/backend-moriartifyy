/**
 * Script de depuración para verificar el acceso a planes
 */

import { database } from '../../config/database.js';
import { Plan, Usuario, Suscripcion, setupRelations } from '../../models/index.js';
import { PlanAccessService } from '../../services/planAccess.service.js';
import { Op } from 'sequelize';

async function debugPlanAccess() {
  console.log('🔍 Depurando acceso a planes...\n');
  
  try {
    await database.testConnection();
    await setupRelations();
    
    // 1. Verificar planes en la base de datos
    console.log('1️⃣ Planes en la base de datos:');
    const planes = await Plan.findAll();
    planes.forEach((plan: any) => {
      const precio = plan.precio;
      const precioNumerico = parseFloat(precio.toString());
      const esPlanPago = precioNumerico > 0;
      console.log(`   - ${plan.nombre}:`);
      console.log(`     precio (raw): ${precio} (tipo: ${typeof precio})`);
      console.log(`     precio (parseFloat): ${precioNumerico}`);
      console.log(`     es_plan_pago: ${esPlanPago}`);
      console.log('');
    });
    
    // 2. Verificar usuario de prueba
    console.log('2️⃣ Verificando usuario estandar@test.com:');
    const usuario = await Usuario.findOne({
      where: { correo: 'estandar@test.com' }
    });
    
    if (!usuario) {
      console.log('   ❌ Usuario no encontrado');
      return;
    }
    
    console.log(`   ✅ Usuario encontrado: ID=${usuario.id}`);
    
    // 3. Verificar suscripción
    console.log('\n3️⃣ Verificando suscripción:');
    const suscripcion = await Suscripcion.findOne({
      where: {
        usuario_id: usuario.id,
        status: true,
        estado_pago: 'aprobado',
        fecha_fin: { [Op.gte]: new Date() }
      },
      include: [{ model: Plan, as: 'planDeSuscripcion' }]
    });
    
    if (!suscripcion) {
      console.log('   ❌ No hay suscripción activa');
      return;
    }
    
    console.log(`   ✅ Suscripción encontrada: ID=${suscripcion.id}`);
    const plan = (suscripcion as any).planDeSuscripcion;
    console.log(`   Plan: ${plan.nombre}`);
    console.log(`   Precio (raw): ${plan.precio} (tipo: ${typeof plan.precio})`);
    console.log(`   Precio (parseFloat): ${parseFloat(plan.precio.toString())}`);
    
    // 4. Verificar con PlanAccessService
    console.log('\n4️⃣ Verificando con PlanAccessService:');
    const planAccess = await PlanAccessService.getUserPlanAccess(usuario.id);
    console.log(`   hasActiveSubscription: ${planAccess.hasActiveSubscription}`);
    console.log(`   plan.nombre: ${planAccess.plan?.nombre}`);
    console.log(`   plan.es_plan_pago: ${planAccess.plan?.es_plan_pago}`);
    console.log(`   plan.contenido_premium: ${planAccess.plan?.contenido_premium}`);
    
    // 5. Verificar canAccessPremium
    console.log('\n5️⃣ Verificando canAccessPremium:');
    const canAccess = await PlanAccessService.canAccessPremium(usuario.id);
    console.log(`   canAccessPremium: ${canAccess}`);
    
    // 6. Simular verificación de acceso a contenido
    console.log('\n6️⃣ Simulando verificación de acceso a contenido premium:');
    const isPremiumContent = true;
    const hasPaidSubscription = planAccess.hasActiveSubscription && (planAccess.plan?.es_plan_pago ?? false);
    const hasAccess = !isPremiumContent || hasPaidSubscription;
    
    console.log(`   Contenido es premium: ${isPremiumContent}`);
    console.log(`   Usuario tiene suscripción de pago: ${hasPaidSubscription}`);
    console.log(`   Usuario tiene acceso: ${hasAccess}`);
    console.log(`   Contenido bloqueado: ${isPremiumContent && !hasAccess}`);
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await database.closeConnection();
  }
}

// Ejecutar
debugPlanAccess()
  .then(() => {
    console.log('\n✅ Depuración completada');
    process.exit(0);
  })
  .catch((err) => {
    console.error('💥 Error en depuración:', err);
    process.exit(1);
  });
