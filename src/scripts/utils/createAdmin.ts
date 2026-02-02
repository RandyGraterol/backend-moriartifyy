import { database } from '../../config/database.js';
import { Usuario } from '../../models/index.js';
import bcrypt from 'bcryptjs';

async function createAdmin() {
  try {
    await database.testConnection();
    
    // Verificar si ya existe un admin
    const existingAdmin = await Usuario.findOne({
      where: { tipo_user: 'admin' }
    });
    
    if (existingAdmin) {
      console.log('✅ Ya existe un usuario administrador:');
      console.log(`   Nombre: ${existingAdmin.nombre} ${existingAdmin.apellido}`);
      console.log(`   Correo: ${existingAdmin.correo}`);
      await database.closeConnection();
      return;
    }
    
    // Crear usuario admin
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('admin123', salt);
    
    const admin = await Usuario.create({
      perfil: 'admin-default.jpg',
      nombre: 'Admin',
      apellido: 'Sistema',
      password: hashedPassword,
      cedula: '00000000',
      correo: 'admin@moriartify.com',
      telefono: '+58 412 0000000',
      tipo_user: 'admin',
      status: true
    });
    
    console.log('\n✅ Usuario administrador creado exitosamente!');
    console.log('================================');
    console.log(`Correo: ${admin.correo}`);
    console.log(`Contraseña: admin123`);
    console.log(`Tipo: ${admin.tipo_user}`);
    console.log('\n⚠️  IMPORTANTE: Cambia la contraseña después del primer login');
    
    await database.closeConnection();
  } catch (error) {
    console.error('❌ Error creando administrador:', error);
  }
}

createAdmin();
