import { database } from '../../config/database.js';
import { Usuario } from '../../models/index.js';
import bcrypt from 'bcryptjs';

async function createOperator() {
  try {
    await database.testConnection();
    
    // Verificar si ya existe un operador
    const existingOperator = await Usuario.findOne({
      where: { correo: 'operador@moriartify.com' }
    });
    
    if (existingOperator) {
      console.log('✅ Ya existe un usuario operador:');
      console.log(`   Nombre: ${existingOperator.nombre} ${existingOperator.apellido}`);
      console.log(`   Correo: ${existingOperator.correo}`);
      await database.closeConnection();
      return;
    }
    
    // Crear usuario operador
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('operador123', salt);
    
    const operador = await Usuario.create({
      perfil: 'operador-default.jpg',
      nombre: 'Operador',
      apellido: 'Soporte',
      password: hashedPassword,
      cedula: '11111111',
      correo: 'operador@moriartify.com',
      telefono: '+58 412 1111111',
      tipo_user: 'operador',
      status: true
    });
    
    console.log('\n✅ Usuario operador creado exitosamente!');
    console.log('================================');
    console.log(`Correo: ${operador.correo}`);
    console.log(`Contraseña: operador123`);
    console.log(`Tipo: ${operador.tipo_user}`);
    console.log('\n⚠️  IMPORTANTE: Cambia la contraseña después del primer login');
    
    await database.closeConnection();
  } catch (error) {
    console.error('❌ Error creando operador:', error);
  }
}

createOperator();
