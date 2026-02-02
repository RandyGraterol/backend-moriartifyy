import { database } from '../config/database.js';
import { Usuario } from '../models/user.model.js';
import bcrypt from 'bcryptjs';

const testUsers = [
  {
    nombre: 'Admin',
    apellido: 'Sistema',
    correo: 'admin@moriartify.com',
    password: 'admin123',
    cedula: '10000001',
    telefono: '0412-1234567',
    tipo_user: 'admin',
    status: true
  },
  {
    nombre: 'Operador',
    apellido: 'Prueba',
    correo: 'operador@moriartify.com',
    password: 'operador123',
    cedula: '10000002',
    telefono: '0412-2345678',
    tipo_user: 'operador',
    status: true
  },
  {
    nombre: 'Cliente',
    apellido: 'Prueba',
    correo: 'cliente@moriartify.com',
    password: 'cliente123',
    cedula: '10000003',
    telefono: '0412-3456789',
    tipo_user: 'cliente',
    status: true
  }
];

async function createTestUsers() {
  try {
    await database.testConnection();
    await database.syncDatabase({ alter: true });

    console.log('\n📋 Verificando usuarios de prueba...\n');

    for (const userData of testUsers) {
      const existing = await Usuario.findOne({ where: { correo: userData.correo } });
      
      if (existing) {
        console.log(`✅ ${userData.tipo_user.toUpperCase()} ya existe:`);
      } else {
        const hashedPassword = await bcrypt.hash(userData.password, 10);
        await Usuario.create({ ...userData, password: hashedPassword });
        console.log(`🆕 ${userData.tipo_user.toUpperCase()} creado:`);
      }
      
      console.log(`   📧 Correo: ${userData.correo}`);
      console.log(`   🔑 Password: ${userData.password}`);
      console.log('');
    }

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📝 RESUMEN DE CREDENCIALES:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('ADMIN:    admin@moriartify.com / admin123');
    console.log('OPERADOR: operador@moriartify.com / operador123');
    console.log('CLIENTE:  cliente@moriartify.com / cliente123');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await database.closeConnection();
    process.exit(0);
  }
}

createTestUsers();
