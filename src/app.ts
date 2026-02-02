import 'reflect-metadata'; // Necesario para sequelize-typescript
import express, { Application, Request, Response, NextFunction } from 'express';
import * as dotenv from 'dotenv';
import cors from 'cors';
import path from 'path';
import session from 'express-session';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
//import cron from "node-cron";
import {Op} from 'sequelize';
import { setupRelations ,Suscripcion} from '@models/index.js';
import { database } from '@config/database.js';
import { SessionCleanupService } from '@services/sessionCleanup.service.js';
import authRoutes from '@routes/auth.routes.js';
import usersRoutes from '@routes/users.routes.js';
import peliculasRoutes from '@routes/peliculas.routes.js';
import seriesRoutes from '@routes/series.routes.js';
import categoriasRoutes from '@routes/categorias.routes.js';
import planesRoutes from '@routes/planes.routes.js';
import suscripcionesRoutes from '@routes/suscripciones.routes.js';
import contentRoutes from '@routes/content.js';
import descargasRoutes from '@routes/descargas.routes.js';
import dispositivosRoutes from '@routes/dispositivos.routes.js';
import visualizacionesRoutes from '@routes/visualizaciones.routes.js';
import favoritosRoutes from '@routes/favoritos.routes.js';
import statsRoutes from '@routes/stats.routes.js';
import ticketsRoutes from '@routes/tickets.routes.js';
import operatorRoutes from '@routes/operator.routes.js';
import trailersRoutes from '@routes/trailers.routes.js';
import clienteRoutes from '@routes/cliente.routes.js';
import solicitudCancelacionRoutes from '@routes/solicitudCancelacion.routes.js';
import notificacionesRoutes from '@routes/notificaciones.routes.js';
import twoFactorRoutes from '@routes/twoFactor.routes.js';
import streamRoutes from '@routes/stream.routes.js';
import paymentRoutes from '@routes/payment.routes.js';
import webhookRoutes from '@routes/webhook.routes.js';

// Configuración de paths
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuración de variables de entorno
// En desarrollo: src/app.ts -> busca .env en la raíz
// En producción: dist/app.js -> busca .env en la raíz (un nivel arriba)
const envPath = process.env.NODE_ENV === 'production' 
  ? path.resolve(__dirname, '..', '.env')  // dist/ -> raíz
  : path.resolve(__dirname, '..', '.env'); // src/ -> raíz

console.log('🔧 Cargando variables de entorno desde:', envPath);
dotenv.config({ path: envPath });

// Verificar que las variables críticas estén cargadas
console.log('📋 Variables de entorno cargadas:');
console.log('   - NODE_ENV:', process.env.NODE_ENV || 'development');
console.log('   - USE_SQLITE:', process.env.USE_SQLITE || 'no definido');
console.log('   - DB_HOST:', process.env.DB_HOST || 'no definido');
console.log('   - DB_NAME:', process.env.DB_NAME || 'no definido');

const app: Application = express();

// Deshabilitar X-Powered-By inmediatamente
app.disable('x-powered-by');

const corsOptions = {
  origin: '*', // Permite todos los orígenes temporalmente
  credentials: true,
  // ... resto de la configuración
};
app.use(cors(corsOptions));

// Configuración de archivos estáticos para uploads
// __dirname apunta a src/ en desarrollo y dist/ en producción
// Los archivos se guardan en public/uploads relativo al directorio actual

// Rutas estáticas para desarrollo y producción
// 1. Uploads en public/uploads (imágenes de perfil, etc.)
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));

// 2. Uploads en la carpeta uploads de la raíz (comprobantes, portadas)
// En desarrollo: ../uploads (desde src/)
// En producción: ../uploads (desde dist/)
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// 3. Archivos públicos generales
app.use(express.static(path.join(__dirname, 'public')));

// RUTAS ESTÁTICAS CON PREFIJO PARA PRODUCCIÓN (PROXY LITESPEED/HOSTINGER)
app.use('/backendjesus/uploads', express.static(path.join(__dirname, 'public', 'uploads')));
app.use('/backendjesus/uploads', express.static(path.join(__dirname, '..', 'uploads')));
app.use('/backendjesus', express.static(path.join(__dirname, 'public')));

// Log para debug de rutas de uploads
console.log('📁 Rutas de uploads configuradas:');
console.log('   - public/uploads:', path.join(__dirname, 'public', 'uploads'));
console.log('   - uploads:', path.join(__dirname, '..', 'uploads'));

// Configuración de sesión (actualizada para CORS)
app.use(session({
  secret: 'mi_secreto',
  resave: false,
  saveUninitialized: true,
  cookie: { 
    secure: false, // Cambia a true en producción con HTTPS
    sameSite: 'lax', // Importante para CORS
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 1 día
  }
}));

// Middlewares
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// ============================================
// MIDDLEWARES DE SEGURIDAD (inline)
// ============================================

// Request ID middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const requestId = crypto.randomBytes(16).toString('hex');
  req.headers['x-request-id'] = requestId;
  res.setHeader('X-Request-ID', requestId);
  next();
});

// Security headers
app.use((req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.removeHeader('X-Powered-By');
  next();
});

// Middleware de logging para debug de rutas (solo en desarrollo)
if (process.env.NODE_ENV !== 'production') {
  app.use((req: Request, res: Response, next: NextFunction) => {
    console.log(`📍 ${req.method} ${req.path}`);
    next();
  });
}

// Manejo de errores global
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error global:', err.stack);
  res.status(500).json({ error: 'Ocurrió un error interno' });
});

// Función para limpieza antes de cerrar
async function gracefulShutdown() {
  console.log('\n🔌 Iniciando cierre limpio...');
  
  try {
    // 1. Detener job de limpieza de sesiones
    SessionCleanupService.stopCleanupJob();
    console.log('🧹 Job de limpieza de sesiones detenido');

    // 2. Cerrar conexión a la base de datos
    await database.closeConnection();
    console.log('✅ Conexiones a base de datos cerradas');
    
    // 2. Cerrar servidor HTTP
    if (server) {
      server.close(() => {
        console.log('🛑 Servidor HTTP detenido');
        process.exit(0);
      });
      
      // Timeout para forzar cierre si tarda demasiado
      setTimeout(()=>{
        console.warn('⚠️ Forzando cierre por timeout');
        process.exit(1);
      }, 5000);
    } else{
      process.exit(0);
    }
  } catch (error){
    console.error('❌ Error durante el cierre:',error);
    process.exit(1);
  }
}
let server: ReturnType<typeof app.listen>;
//RUTAS CON PREFIJO PARA EL PROXY DE LITESPEED QUE FUNCIONA CON HOSTINGER(VPS)
app.use('/backendjesus/auth', authRoutes);
app.use('/backendjesus/', usersRoutes);
app.use('/backendjesus/', peliculasRoutes);
app.use('/backendjesus/', seriesRoutes);
app.use('/backendjesus/', categoriasRoutes);
app.use('/backendjesus/', planesRoutes);
app.use('/backendjesus/', suscripcionesRoutes);
app.use('/backendjesus/api/content', contentRoutes);
app.use('/backendjesus/api/descargas', descargasRoutes);
app.use('/backendjesus/api/visualizaciones', visualizacionesRoutes);
app.use('/backendjesus/api/stats', statsRoutes);
app.use('/backendjesus/api/tickets', ticketsRoutes);
app.use('/backendjesus/api/operator', operatorRoutes);
app.use('/backendjesus/api/trailers', trailersRoutes);
app.use('/backendjesus/api', dispositivosRoutes);
app.use('/backendjesus/api', favoritosRoutes);
app.use('/backendjesus/api/cliente', clienteRoutes);
app.use('/backendjesus/api/admin/solicitudes-cancelacion', solicitudCancelacionRoutes);
app.use('/backendjesus/api/notificaciones', notificacionesRoutes);
app.use('/backendjesus/api/2fa', twoFactorRoutes);
app.use('/backendjesus/api/stream', streamRoutes);
app.use('/backendjesus/api/payments', paymentRoutes);
app.use('/backendjesus/api/webhooks', webhookRoutes);
// Rutas
app.use('/auth', authRoutes);
app.use('/', usersRoutes);
app.use('/', peliculasRoutes);
app.use('/', seriesRoutes);
app.use('/', categoriasRoutes);
app.use('/', planesRoutes);
app.use('/', suscripcionesRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/descargas', descargasRoutes);
app.use('/api/visualizaciones', visualizacionesRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/tickets', ticketsRoutes);
app.use('/api/operator', operatorRoutes);
app.use('/api/trailers', trailersRoutes);
app.use('/api', dispositivosRoutes);
app.use('/api', favoritosRoutes);
app.use('/api/cliente', clienteRoutes);
app.use('/api/admin/solicitudes-cancelacion', solicitudCancelacionRoutes);
app.use('/api/notificaciones', notificacionesRoutes);
app.use('/api/2fa', twoFactorRoutes);
app.use('/api/stream', streamRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/webhooks', webhookRoutes);
// Función para iniciar el servidor
async function startServer(){
  try {
    // 1. Conectar a la base de datos
    if (!await database.testConnection()) {
      throw new Error('No se pudo conectar a la base de datos');
    }
    
    // 2. Sincronizar modelos (force para recrear tablas con nuevos modelos)
    if (!await database.syncDatabase({ force:false,alter:false })) {
      throw new Error('Error al sincronizar modelos con la base de datos');
    }

    // 3. Configurar relaciones después de sincronizar
    await setupRelations();
    
    console.log('✅ Base de datos conectada y modelos sincronizados');
    //actulizar status de suscripcion cada 1 dia a media noche a false si la fecha_fin es menor a la fecha actual
    /*cron.schedule("0 0 * * *", async () => {
    // Ejecuta todos los días a medianoche
    const ahora = new Date();
    await Suscripcion.update(
    { status: false },
    { where: { fecha_fin: { [Op.lt]: ahora } } }
    );
    console.log("Suscripciones vencidas actualizadas");
    });*/
    // 3. Iniciar servidor
    const PORT = process.env.PORT || 3000;
    app.set('trust proxy', true);
    server = app.listen(PORT, () => {
      console.log(`🚀 Servidor ejecutándose en http://localhost:${PORT}`);
    });

    // 4. Iniciar job de limpieza de sesiones inactivas
    SessionCleanupService.startCleanupJob();
    console.log('🧹 Job de limpieza de sesiones iniciado');
    
    // Manejadores para diferentes señales de terminación
    process.on('SIGINT', gracefulShutdown);  // Ctrl+C
    process.on('SIGTERM', gracefulShutdown); // Kill command
    process.on('SIGUSR2', gracefulShutdown); // Nodemon restart
    
    // Manejo específico para reinicio con Nodemon
    process.once('SIGUSR2', async () => {
      await gracefulShutdown();
      process.kill(process.pid, 'SIGUSR2'); // Re-emite la señal
    });
    
  } catch (error) {
    console.error('🔥 Error al iniciar la aplicación:', error);
    process.exit(1);
  }
}

// Iniciar la aplicación
startServer();

