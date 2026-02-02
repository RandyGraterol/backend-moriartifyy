/**
 * Script para verificar y corregir el acceso a contenido premium
 * 
 * Este script:
 * 1. Verifica que la tabla planes exista y tenga datos
 * 2. Verifica que los planes tengan precios correctos
 * 3. Verifica que haya usuarios con suscripciones activas
 * 4. Muestra un resumen del estado del sistema
 */

import { database } from '../../config/database.js';
import { Plan, Usuario, Suscripcion, Pelicula, Serie, setupRelations } from '../../models/index.js';
import { Op } from 'sequelize';

async function verifyPremiumAccess() {
  console.log('🔍 Verificando acceso a contenido premium...\n');
  
  try {
    await database.testConnection();
    
    // Configurar relaciones primero
    await setupRelations();
    
    // 1. Verificar planes
    console.log('1️⃣ Verificando planes...');
    const planes = await Plan.findAll();
    
    if (planes.length === 0) {
      console.log('❌ No hay planes en la base de datos');
      console.log('   Ejecuta: npm run seed\n');
      return;
    }
    
    console.log(`✅ Encontrados ${planes.length} planes:\n`);
    planes.forEach((plan: any) => {
      const precio = parseFloat(plan.precio.toString());
      const esPlanPago = precio > 0;
      console.log(`   - ${plan.nombre}:`);
      console.log(`     Precio: $${precio}`);
      console.log(`     Es plan de pago: ${esPlanPago ? 'Sí' : 'No'}`);
      console.log(`     Max visualizaciones: ${plan.max_visualizaciones === 0 ? 'Ilimitado' : plan.max_visualizaciones}`);
      console.log('');
    });
    
    // 2. Verificar usuarios con suscripciones activas
    console.log('2️⃣ Verificando usuarios con suscripciones activas...');
    const suscripcionesActivas = await Suscripcion.findAll({
      where: {
        status: true,
        estado_pago: 'aprobado',
        fecha_fin: { [Op.gte]: new Date() }
      },
      include: [
        { model: Usuario, as: 'usuarioDeSuscripcion', attributes: ['id', 'nombre', 'correo'] },
        { model: Plan, as: 'planDeSuscripcion', attributes: ['id', 'nombre', 'precio'] }
      ]
    });
    
    if (suscripcionesActivas.length === 0) {
      console.log('❌ No hay usuarios con suscripciones activas');
      console.log('   Ejecuta: npm run seed\n');
      return;
    }
    
    console.log(`✅ Encontradas ${suscripcionesActivas.length} suscripciones activas:\n`);
    suscripcionesActivas.forEach((sub: any) => {
      const usuario = (sub as any).usuarioDeSuscripcion;
      const plan = (sub as any).planDeSuscripcion;
      const precio = parseFloat(plan.precio.toString());
      const esPlanPago = precio > 0;
      const diasRestantes = Math.ceil(
        (new Date((sub as any).fecha_fin).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      );
      
      console.log(`   - Usuario: ${usuario.nombre} (${usuario.correo})`);
      console.log(`     Plan: ${plan.nombre} ($${precio})`);
      console.log(`     Es plan de pago: ${esPlanPago ? 'Sí ✓' : 'No ✗'}`);
      console.log(`     Días restantes: ${diasRestantes}`);
      console.log(`     ${esPlanPago ? '✅ PUEDE VER CONTENIDO PREMIUM' : '❌ NO PUEDE VER CONTENIDO PREMIUM'}`);
      console.log('');
    });
    
    // 3. Verificar contenido premium
    console.log('3️⃣ Verificando contenido premium...');
    const peliculasPremium = await Pelicula.count({ where: { es_premium: true } });
    const peliculasGratis = await Pelicula.count({ where: { es_premium: false } });
    const seriesPremium = await Serie.count({ where: { es_premium: true } });
    const seriesGratis = await Serie.count({ where: { es_premium: false } });
    
    console.log(`   Películas: ${peliculasGratis} gratuitas, ${peliculasPremium} premium`);
    console.log(`   Series: ${seriesGratis} gratuitas, ${seriesPremium} premium\n`);
    
    // 4. Resumen
    console.log('📊 RESUMEN');
    console.log('═══════════════════════════════════════════════════════════════');
    
    const planesDePago = planes.filter((p: any) => parseFloat(p.precio.toString()) > 0);
    const usuariosConPlanDePago = suscripcionesActivas.filter((sub: any) => {
      const plan = (sub as any).planDeSuscripcion;
      return parseFloat(plan.precio.toString()) > 0;
    });
    
    console.log(`✅ Planes de pago disponibles: ${planesDePago.length}`);
    console.log(`✅ Usuarios con plan de pago activo: ${usuariosConPlanDePago.length}`);
    console.log(`✅ Contenido premium disponible: ${peliculasPremium + seriesPremium}`);
    console.log('');
    
    if (usuariosConPlanDePago.length > 0) {
      console.log('🎉 SISTEMA CONFIGURADO CORRECTAMENTE');
      console.log('');
      console.log('Los siguientes usuarios PUEDEN ver contenido premium:');
      usuariosConPlanDePago.forEach((sub: any) => {
        const usuario = (sub as any).usuarioDeSuscripcion;
        const plan = (sub as any).planDeSuscripcion;
        console.log(`   - ${usuario.correo} (Plan: ${plan.nombre})`);
      });
    } else {
      console.log('⚠️  NO HAY USUARIOS CON PLAN DE PAGO ACTIVO');
      console.log('   Ejecuta: npm run seed');
    }
    
    console.log('═══════════════════════════════════════════════════════════════\n');
    
    // 5. Instrucciones
    console.log('📝 INSTRUCCIONES PARA PROBAR:');
    console.log('');
    console.log('1. Inicia sesión con un usuario que tenga plan de pago:');
    if (usuariosConPlanDePago.length > 0) {
      const usuario = (usuariosConPlanDePago[0] as any).usuarioDeSuscripcion;
      console.log(`   Email: ${usuario.correo}`);
      console.log(`   Password: (según tu seed)`);
    }
    console.log('');
    console.log('2. Navega a la sección de películas o series');
    console.log('');
    console.log('3. Intenta reproducir contenido premium');
    console.log('');
    console.log('4. Deberías poder ver el contenido sin restricciones');
    console.log('');
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await database.closeConnection();
  }
}

// Ejecutar
verifyPremiumAccess()
  .then(() => {
    console.log('✅ Verificación completada');
    process.exit(0);
  })
  .catch((err) => {
    console.error('💥 Error en verificación:', err);
    process.exit(1);
  });
