import * as dotenv from 'dotenv';
import { Request, Response } from 'express';
import { Usuario, Plan, Suscripcion, Sesion } from '@models/index.js';
import jwt from "jsonwebtoken";
import bcrypt from 'bcryptjs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Op } from 'sequelize';
// Configuración de variables de entorno
dotenv.config();
import 'express-session';
declare module 'express-session' {
  interface SessionData {
    userId: any; // o el tipo específico de tu usuario
  }
}
// Configuración de paths
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Función para obtener información del dispositivo
function getDeviceInfo(userAgent: string): string {
  if (userAgent.includes('Mobile')) return 'Móvil';
  if (userAgent.includes('Tablet')) return 'Tablet';
  if (userAgent.includes('Windows')) return 'Windows PC';
  if (userAgent.includes('Mac')) return 'Mac';
  if (userAgent.includes('Linux')) return 'Linux PC';
  return 'Desconocido';
}

export class AuthController {
  static async login(req: Request, res: Response) {
    try {
      const { correo, password, twoFactorCode } = req.body;
      
      // Verificar si el usuario existe
      const user = await Usuario.findOne({ where: { correo } });
      if (!user) {
        return res.status(400).json({ message: 'Credenciales inválidas' });
      }
      console.log('USUARIO ENCONTRADO!!');
      
      // Verificar la contraseña
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(400).json({ message: 'Credenciales inválidas' });
      }
      console.log('USUARIO LOGEADO!!');

      // Verificar si el usuario tiene 2FA habilitado
      if (user.two_factor_enabled && user.two_factor_secret) {
        // Si no se proporcionó código 2FA, indicar que se requiere
        if (!twoFactorCode) {
          return res.status(200).json({
            success: true,
            requires2FA: true,
            userId: user.id,
            message: 'Se requiere código de autenticación de dos factores'
          });
        }

        // Verificar el código 2FA
        const speakeasy = await import('speakeasy');
        let verified = speakeasy.default.totp.verify({
          secret: user.two_factor_secret,
          encoding: 'base32',
          token: twoFactorCode,
          window: 2
        });

        // Si no es válido como TOTP, verificar si es un código de respaldo
        if (!verified && user.two_factor_backup_codes) {
          try {
            const backupCodes: string[] = JSON.parse(user.two_factor_backup_codes);
            const codeIndex = backupCodes.indexOf(twoFactorCode.toUpperCase());
            
            if (codeIndex !== -1) {
              // Código de respaldo válido - eliminarlo (un solo uso)
              backupCodes.splice(codeIndex, 1);
              await user.update({
                two_factor_backup_codes: JSON.stringify(backupCodes)
              });
              verified = true;
              console.log(`[2FA] Código de respaldo usado por usuario ${user.id}`);
            }
          } catch (e) {
            console.error('[2FA] Error parsing backup codes:', e);
          }
        }

        if (!verified) {
          return res.status(400).json({ 
            message: 'Código de autenticación inválido',
            requires2FA: true,
            userId: user.id
          });
        }
        console.log('[2FA] Código verificado correctamente');
      }

      // Obtener el plan activo del usuario
      const suscripcionActiva = await Suscripcion.findOne({
        where: {
          usuario_id: user.id,
          status: true,
          estado_pago: 'aprobado',
          fecha_fin: { [Op.gte]: new Date() }
        },
        include: [{ model: Plan, as: 'planDeSuscripcion' }],
        order: [['fecha_fin', 'DESC']]
      });

      const planActivo = suscripcionActiva?.plan || await Plan.findOne({ where: { nombre: 'Gratis' } });
      const maxDispositivos = planActivo?.max_dispositivos || 1;

      // Los administradores no tienen límite de sesiones
      const isAdmin = user.tipo_user === 'admin';
      
      if (!isAdmin) {
        // Limpiar sesiones inactivas (más de 3 minutos sin actividad)
        const timeoutDate = new Date(Date.now() - 3 * 60 * 1000); // 3 minutos
        await Sesion.update(
          { activa: false },
          { 
            where: { 
              usuario_id: user.id, 
              activa: true,
              ultimo_acceso: { [Op.lt]: timeoutDate }
            } 
          }
        );

        // Verificar límite de dispositivos solo para usuarios no-admin
        // Solo contar sesiones activas recientes (< 3 minutos)
        const sesionesActivas = await Sesion.count({
          where: {
            usuario_id: user.id,
            activa: true,
            ultimo_acceso: { [Op.gte]: timeoutDate }
          }
        });

        if (sesionesActivas >= maxDispositivos) {
          return res.status(403).json({ 
            message: `Has alcanzado el límite de ${maxDispositivos} dispositivo(s) para tu plan ${planActivo?.nombre || 'Gratis'}. Cierra sesión en otro dispositivo para continuar.`,
            code: 'MAX_DEVICES_REACHED',
            maxDispositivos,
            sesionesActivas
          });
        }
      }
      
      // Actualizar último acceso
      await user.update({ ultimo_acceso: new Date() });
      
      // Crear token JWT con información completa
      const token = jwt.sign(
        { 
          id: user.id, 
          correo: user.correo, 
          tipo_user: user.tipo_user,
          nombre: user.nombre,
          apellido: user.apellido
        },
        process.env.JWT_SECRET || "secreto_ultra_seguro",
        { expiresIn: "24h" }
      );

      // Registrar la sesión
      const userAgent = req.headers['user-agent'] || '';
      const ip = req.ip || req.socket.remoteAddress || '';
      
      await Sesion.create({
        usuario_id: user.id,
        token,
        dispositivo: getDeviceInfo(userAgent),
        ip,
        user_agent: userAgent.substring(0, 500),
        activa: true,
        ultimo_acceso: new Date()
      });
      
      const userResponse = {
        id: user.id,
        correo: user.correo,
        tipo_user: user.tipo_user,
        nombre: user.nombre,
        apellido: user.apellido,
        perfil: user.perfil,
        cedula: user.cedula,
        telefono: user.telefono
      };
      
      console.log("TOKEN GENERADO!!");
      req.session.userId = user.id;
      console.log('SESION INICIADA!!');
      
      res.json({
        success: true,
        message: 'Inicio de sesión exitoso',
        token,
        user: userResponse
      });
    } catch (error) {
      console.error('Error en el login:', error);
      res.status(500).json({ message: 'Error en el servidor' });
    }
  }
  static async register(req: Request, res: Response){
    try {
      console.log('INICIANDO CONTROLADOR REGISTRO!!');
      if (!req.file) {
        return res.status(400).json({ message: 'No se subió ningún archivo' });
      }
      console.log('SE ENCONTRO LA IMAGEN')
      let perfil:string = req.file.filename;
      console.log('Archivo subido:', perfil);
      if (!perfil) {
        return res.status(400).json({ message: 'El archivo de perfil es obligatorio' });
      } 
      const {
        nombre,
        apellido,
        password,
        cedula,
        correo,
        telefono
      } = req.body;
      // Verificar si el usuario ya existe por email o cédula
      const existingUser = await Usuario.findOne({
        where: {
          [Op.or]: [
            { correo },
            { cedula }
          ]
        }
      });
      if (existingUser) {
        return res.status(400).json({ 
          message: existingUser.correo === correo 
          ? 'El email ya está registrado' 
          : 'La cédula ya está registrada' 
        });
      }
      // Hash de la contraseña
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      console.log('REGISTRANDO USUARIO!!');
      // Crear nuevo usuario
      const newUser = await Usuario.create({
        perfil,
        nombre,
        apellido,
        password:hashedPassword,
        cedula,
        correo,
        telefono,
      });
      console.log('USUARIO REGISTRADO!!');

      // Asignar plan gratis automáticamente
      const planGratis = await Plan.findOne({ where: { nombre: 'Gratis' } });
      if (planGratis) {
        const fechaInicio = new Date();
        const fechaFin = new Date();
        fechaFin.setFullYear(fechaFin.getFullYear() + 1); // Plan gratis válido por 1 año

        await Suscripcion.create({
          titulo: `Suscripción ${planGratis.nombre}`,
          status: true,
          usuario_id: newUser.id,
          plan_id: planGratis.id,
          fecha_inicio: fechaInicio,
          fecha_fin: fechaFin,
          estado_pago: 'aprobado', // Plan gratis se aprueba automáticamente
          monto: 0
        });
        console.log('PLAN GRATIS ASIGNADO!!');
      }

      const data={
        perfil,
        nombre,
        apellido,
        password:hashedPassword,
        cedula,
        correo,
        telefono,
      }
      console.log('DATA A ENVIAR:', data);
      res.status(201).json({
        message: 'Usuario registrado exitosamente',
        data
      });
      console.log('RESPUESTA ENVIADA!!');
    } catch (error) {
      console.error('Error en el registro:', error);
      res.status(500).json({ message: 'Error en el servidor' });
    }
  }
  
  static async verifyToken(req: Request, res: Response) {
    try {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];

      if (!token) {
        return res.status(401).json({ 
          success: false, 
          message: 'Token no proporcionado' 
        });
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET || "secreto_ultra_seguro") as any;
      
      // Verificar que el usuario aún existe
      const user = await Usuario.findByPk(decoded.id);
      
      if (!user) {
        return res.status(404).json({ 
          success: false, 
          message: 'Usuario no encontrado' 
        });
      }

      // Actualizar último acceso de la sesión
      await Sesion.update(
        { ultimo_acceso: new Date() },
        { where: { token, activa: true } }
      );

      res.json({
        success: true,
        message: 'Token válido',
        user: {
          id: user.id,
          correo: user.correo,
          tipo_user: user.tipo_user,
          nombre: user.nombre,
          apellido: user.apellido
        }
      });
    } catch (error) {
      console.error('Error verificando token:', error);
      res.status(403).json({ 
        success: false, 
        message: 'Token inválido o expirado' 
      });
    }
  }

  // Cerrar sesión actual
  static async logout(req: Request, res: Response) {
    try {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];

      if (token) {
        await Sesion.update(
          { activa: false },
          { where: { token } }
        );
      }

      req.session.destroy(() => {});
      
      res.json({
        success: true,
        message: 'Sesión cerrada exitosamente'
      });
    } catch (error) {
      console.error('Error en logout:', error);
      res.status(500).json({ message: 'Error al cerrar sesión' });
    }
  }

  // Obtener sesiones activas del usuario
  static async getSesiones(req: Request, res: Response) {
    try {
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];

      if (!token) {
        return res.status(401).json({ message: 'Token no proporcionado' });
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET || "secreto_ultra_seguro") as any;
      
      const sesiones = await Sesion.findAll({
        where: {
          usuario_id: decoded.id,
          activa: true
        },
        attributes: ['id', 'dispositivo', 'ip', 'ultimo_acceso', 'createdAt'],
        order: [['ultimo_acceso', 'DESC']]
      });

      // Obtener el plan activo para saber el límite
      const suscripcionActiva = await Suscripcion.findOne({
        where: {
          usuario_id: decoded.id,
          status: true,
          estado_pago: 'aprobado',
          fecha_fin: { [Op.gte]: new Date() }
        },
        include: [{ model: Plan, as: 'planDeSuscripcion' }],
        order: [['fecha_fin', 'DESC']]
      });

      const planActivo = suscripcionActiva?.plan || await Plan.findOne({ where: { nombre: 'Gratis' } });

      res.json({
        success: true,
        sesiones,
        maxDispositivos: planActivo?.max_dispositivos || 1,
        plan: planActivo?.nombre || 'Gratis'
      });
    } catch (error) {
      console.error('Error obteniendo sesiones:', error);
      res.status(500).json({ message: 'Error al obtener sesiones' });
    }
  }

  // Cerrar una sesión específica
  static async cerrarSesion(req: Request, res: Response) {
    try {
      const { sesionId } = req.params;
      const authHeader = req.headers['authorization'];
      const token = authHeader && authHeader.split(' ')[1];

      if (!token) {
        return res.status(401).json({ message: 'Token no proporcionado' });
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET || "secreto_ultra_seguro") as any;
      
      // Verificar que la sesión pertenece al usuario
      const sesion = await Sesion.findOne({
        where: {
          id: sesionId,
          usuario_id: decoded.id
        }
      });

      if (!sesion) {
        return res.status(404).json({ message: 'Sesión no encontrada' });
      }

      await sesion.update({ activa: false });

      res.json({
        success: true,
        message: 'Sesión cerrada exitosamente'
      });
    } catch (error) {
      console.error('Error cerrando sesión:', error);
      res.status(500).json({ message: 'Error al cerrar sesión' });
    }
  }

  // Establecer contraseña para usuario nuevo (desde solicitud de suscripción)
  static async establecerPassword(req: Request, res: Response) {
    try {
      const { usuario_id, email, password } = req.body;

      if (!usuario_id || !email || !password) {
        return res.status(400).json({ 
          success: false,
          message: 'Se requieren usuario_id, email y password' 
        });
      }

      if (password.length < 6) {
        return res.status(400).json({ 
          success: false,
          message: 'La contraseña debe tener al menos 6 caracteres' 
        });
      }

      // Buscar el usuario
      const usuario = await Usuario.findOne({
        where: {
          id: usuario_id,
          correo: email
        }
      });

      if (!usuario) {
        return res.status(404).json({ 
          success: false,
          message: 'Usuario no encontrado' 
        });
      }

      // Hash de la nueva contraseña
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      // Actualizar la contraseña
      await usuario.update({ password: hashedPassword });

      console.log('[AuthController] Contraseña establecida para usuario:', usuario_id);

      res.json({
        success: true,
        message: 'Contraseña establecida exitosamente. Ya puedes iniciar sesión.'
      });
    } catch (error) {
      console.error('Error estableciendo contraseña:', error);
      res.status(500).json({ 
        success: false,
        message: 'Error al establecer la contraseña' 
      });
    }
  }
}