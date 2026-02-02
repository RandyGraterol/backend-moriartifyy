import { database } from '../../config/database.js';
import { Usuario } from '../../models/index.js';

async function checkUsers() {
  try {
    await database.testConnection();
    
    const users = await Usuario.findAll({
      attributes: ['id', 'nombre', 'apellido', 'correo', 'tipo_user', 'status']
    });
    
    console.log('\n📋 Usuarios en la base de datos:');
    console.log('================================');
    
    if (users.length === 0) {
      console.log('❌ No hay usuarios en la base de datos');
    } else {
      users.forEach((user: any) => {
        console.log(`\nID: ${user.id}`);
        console.log(`Nombre: ${user.nombre} ${user.apellido}`);
        console.log(`Correo: ${user.correo}`);
        console.log(`Tipo: ${user.tipo_user}`);
        console.log(`Status: ${user.status ? 'Activo' : 'Inactivo'}`);
        console.log('---');
      });
    }
    
    await database.closeConnection();
  } catch (error) {
    console.error('Error:', error);
  }
}

checkUsers();
