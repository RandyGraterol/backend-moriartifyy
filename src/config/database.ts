import { Sequelize } from 'sequelize-typescript';
import path from 'path';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { Usuario, Categoria, Plan, Pelicula, Serie, Capitulo, Suscripcion, Configuracion, Notificacion, Descarga, Sesion, Visualizacion, Favorito, Ticket, Trailer, SolicitudCancelacion } from '@models/index.js';

// Configuración de paths
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Asegurar que las variables de entorno estén cargadas
// En desarrollo: src/config/database.ts -> busca .env en la raíz (../../.env)
// En producción: dist/config/database.js -> busca .env en la raíz (../../.env)
const envPath = path.resolve(__dirname, '..', '..', '.env');
dotenv.config({ path: envPath });

const env = process.env.NODE_ENV || 'development';

// Usar SQLite en desarrollo, MySQL en producción
// Prioridad: USE_SQLITE explícito > NODE_ENV
const USE_SQLITE = process.env.USE_SQLITE === 'true' || (env === 'development' && process.env.USE_SQLITE !== 'false');

// Log de configuración para debug
console.log('🔍 Configuración de base de datos:');
console.log('   - NODE_ENV:', env);
console.log('   - USE_SQLITE (env):', process.env.USE_SQLITE);
console.log('   - USE_SQLITE (calculado):', USE_SQLITE);
console.log('   - DB_HOST:', process.env.DB_HOST);
console.log('   - DB_NAME:', process.env.DB_NAME);

// Configuración de MySQL desde variables de entorno
const DB_CONFIG = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  database: process.env.DB_NAME || 'srv1_moriartify',
  username: process.env.DB_USER || 'srv1_moriartify',
  password: process.env.DB_PASSWORD || '*M2Q2tMfs5PZ%Uba',
};

class Database {
  private sequelize: Sequelize;
  
  constructor() {
    if (USE_SQLITE) {
      // Configuración SQLite para desarrollo
      const dbPath = path.join(__dirname, 'base.db');
      console.log('🗄️  Usando SQLite en:', dbPath);
      
      this.sequelize = new Sequelize({
        dialect: 'sqlite',
        storage: dbPath,
        models: [Usuario, Categoria, Plan, Trailer, Pelicula, Serie, Capitulo, Suscripcion, Configuracion, Notificacion, Descarga, Sesion, Visualizacion, Favorito, Ticket, SolicitudCancelacion],
        logging: env === 'development' ? console.log : false,
        define: {
          timestamps: true
        }
      });
    } else {
      // Configuración MySQL para producción
      this.sequelize = new Sequelize({
        database: DB_CONFIG.database,
        dialect: 'mysql',
        host: DB_CONFIG.host,
        port: DB_CONFIG.port,
        username: DB_CONFIG.username,
        password: DB_CONFIG.password,
        models: [Usuario, Categoria, Plan, Trailer, Pelicula, Serie, Capitulo, Suscripcion, Configuracion, Notificacion, Descarga, Sesion, Visualizacion, Favorito, Ticket, SolicitudCancelacion],
        logging: env === 'development' ? console.log : false,
        pool: {
          max: 5,
          min: 0,
          acquire: 60000,
          idle: 10000
        },
        dialectOptions: {
          connectTimeout: 60000,
        },
        define: {
          charset: 'utf8mb4',
          collate: 'utf8mb4_unicode_ci',
          timestamps: true
        },
        timezone: '-05:00'
      });
    }
  }

  /**
   * Autentica la conexión con la base de datos
   */
  public async testConnection(): Promise<boolean> {
    try {
      await this.sequelize.authenticate();
      if (USE_SQLITE) {
        console.log('✅ Conexión a SQLite establecida correctamente');
      } else {
        console.log('✅ Conexión a MySQL establecida correctamente');
        console.log(`   📍 Host: ${DB_CONFIG.host}:${DB_CONFIG.port}`);
        console.log(`   📦 Database: ${DB_CONFIG.database}`);
      }
      return true;
    } catch (error: any) {
      console.error('❌ Error al conectar con la base de datos:', error.message);
      return false;
    }
  }

  /**
   * Sincroniza los modelos con la base de datos
   * @param options Opciones de sincronización: force (recrea tablas) o alter (modifica tablas)
   */
  public async syncDatabase(options: { force?: boolean; alter?: boolean } = {}): Promise<boolean> {
    try {
      const syncOptions = {
        force: options.force || false,
        alter: options.alter !== undefined ? options.alter : false
      };
      await this.sequelize.sync(syncOptions);
      console.log(`🔄 Modelos sincronizados (force: ${syncOptions.force}, alter: ${syncOptions.alter})`);
      return true;
    } catch (error: any) {
      console.error('❌ Error al sincronizar modelos:', error.message);
      return false;
    }
  }
  
  /**
   * Cierra la conexión con la base de datos
   */
  public async closeConnection(): Promise<void> {
    try {
      await this.sequelize.close();
      console.log('🔌 Conexión a la base de datos cerrada');
    } catch (error) {
      console.error('❌ Error al cerrar la conexión:', error);
    }
  }
  
  /**
   * Ejecuta una migración manual (para cambios complejos)
   */
  public async runMigration(sql: string): Promise<boolean> {
    try {
      await this.sequelize.query(sql);
      console.log('🛠 Migración ejecutada correctamente');
      return true;
    } catch (error) {
      console.error('❌ Error en migración:', error);
      return false;
    }
  }
  
  /**
   * Obtiene la instancia de Sequelize
   */
  public getSequelize(): Sequelize {
    return this.sequelize;
  }
}

// Exportamos una instancia singleton de la base de datos
export const database = new Database();
