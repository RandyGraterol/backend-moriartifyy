import { Response } from 'express';
import { Usuario, Suscripcion, Plan, SolicitudCancelacion } from '@models/index.js';
import { AuthRequest } from '@middlewares/auth.js';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';

export class ClienteController {
  
  // Obtener perfil del cliente autenticado
  static getMyProfile = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: 'No autenticado'
        });
      }
      
      const usuario: any = await Usuario.findByPk(userId, {
        attributes: ['id', 'perfil', 'nombre', 'apellido', 'correo', 'telefono', 'cedula', 'tipo_user', 'status', 'createdAt', 'updatedAt'],
        include: [
          {
            model: Suscripcion,
            as: 'suscripcionesDeUsuario',
            where: { status: true },
            required: false,
            include: [
              {
                model: Plan,
                as: 'planDeSuscripcion'
              }
            ]
          }
        ]
      });
      
      if (!usuario) {
        return res.status(404).json({
          success: false,
          error: 'Usuario no encontrado'
        });
      }
      
      const suscripcionActiva = usuario.suscripcionesDeUsuario && usuario.suscripcionesDeUsuario.length > 0
        ? usuario.suscripcionesDeUsuario[0]
        : null;
      
      res.json({
        success: true,
        data: {
          id: usuario.id,
          perfil: usuario.perfil,
          nombre: usuario.nombre,
          apellido: usuario.apellido,
          correo: usuario.correo,
          telefono: usuario.telefono,
          cedula: usuario.cedula,
          tipo_user: usuario.tipo_user,
          status: usuario.status,
          createdAt: usuario.createdAt,
          updatedAt: usuario.updatedAt,
          suscripcion: suscripcionActiva ? {
            id: suscripcionActiva.id,
            titulo: suscripcionActiva.titulo,
            status: suscripcionActiva.status,
            fecha_inicio: suscripcionActiva.fecha_inicio,
            fecha_fin: suscripcionActiva.fecha_fin,
            plan: suscripcionActiva.planDeSuscripcion || null
          } : null
        }
      });
    } catch (error) {
      console.error('Error al obtener perfil:', error);
      res.status(500).json({
        success: false,
        error: 'Error al obtener perfil'
      });
    }
  };
  
  // Actualizar información personal del cliente
  static updateMyProfile = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      const userId = req.user?.id;
      const { nombre, apellido, telefono, cedula } = req.body;
      
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: 'No autenticado'
        });
      }
      
      const usuario = await Usuario.findByPk(userId);
      
      if (!usuario) {
        return res.status(404).json({
          success: false,
          error: 'Usuario no encontrado'
        });
      }
      
      // Preparar datos de actualización
      const updateData: any = {};
      
      if (nombre !== undefined && nombre.trim() !== '') {
        updateData.nombre = nombre.trim();
      }
      
      if (apellido !== undefined && apellido.trim() !== '') {
        updateData.apellido = apellido.trim();
      }
      
      if (telefono !== undefined) {
        updateData.telefono = telefono.trim();
      }
      
      if (cedula !== undefined && cedula.trim() !== '') {
        // Verificar que la cédula no esté en uso por otro usuario
        const existingUser = await Usuario.findOne({
          where: {
            cedula: cedula.trim(),
            id: { [Op.ne]: userId }
          }
        });
        
        if (existingUser) {
          return res.status(400).json({
            success: false,
            error: 'La cédula ya está registrada por otro usuario'
          });
        }
        
        updateData.cedula = cedula.trim();
      }
      
      // Manejar imagen de perfil si se envió
      if (req.file) {
        updateData.perfil = req.file.filename;
      }
      
      // Actualizar usuario
      await usuario.update(updateData);
      
      // Recargar usuario con datos actualizados
      const usuarioActualizado = await Usuario.findByPk(userId, {
        attributes: ['id', 'perfil', 'nombre', 'apellido', 'correo', 'telefono', 'cedula', 'tipo_user', 'status', 'createdAt', 'updatedAt']
      });
      
      res.json({
        success: true,
        message: 'Perfil actualizado exitosamente',
        data: usuarioActualizado
      });
    } catch (error: any) {
      console.error('Error al actualizar perfil:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Error al actualizar perfil'
      });
    }
  };
  
  // Cambiar contraseña del cliente
  static changePassword = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      const userId = req.user?.id;
      const { currentPassword, newPassword, confirmPassword } = req.body;
      
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: 'No autenticado'
        });
      }
      
      // Validar campos requeridos
      if (!currentPassword || !newPassword || !confirmPassword) {
        return res.status(400).json({
          success: false,
          error: 'Todos los campos son requeridos'
        });
      }
      
      // Validar que las contraseñas nuevas coincidan
      if (newPassword !== confirmPassword) {
        return res.status(400).json({
          success: false,
          error: 'Las contraseñas nuevas no coinciden'
        });
      }
      
      // Validar longitud mínima
      if (newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          error: 'La contraseña debe tener al menos 6 caracteres'
        });
      }
      
      const usuario = await Usuario.findByPk(userId);
      
      if (!usuario) {
        return res.status(404).json({
          success: false,
          error: 'Usuario no encontrado'
        });
      }
      
      // Verificar contraseña actual
      const isValidPassword = await bcrypt.compare(currentPassword, usuario.password);
      
      if (!isValidPassword) {
        return res.status(400).json({
          success: false,
          error: 'La contraseña actual es incorrecta'
        });
      }
      
      // Hashear nueva contraseña
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      
      // Actualizar contraseña
      await usuario.update({ password: hashedPassword });
      
      res.json({
        success: true,
        message: 'Contraseña actualizada exitosamente'
      });
    } catch (error) {
      console.error('Error al cambiar contraseña:', error);
      res.status(500).json({
        success: false,
        error: 'Error al cambiar contraseña'
      });
    }
  };
  
  // Cancelar suscripción del cliente - AHORA CREA UNA SOLICITUD
  static cancelSubscription = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      const userId = req.user?.id;
      const { motivo } = req.body;
      
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: 'No autenticado'
        });
      }
      
      if (!motivo || motivo.trim() === '') {
        return res.status(400).json({
          success: false,
          error: 'Debes indicar el motivo de la cancelación'
        });
      }
      
      // Buscar suscripción activa
      const suscripcion = await Suscripcion.findOne({
        where: {
          usuario_id: userId,
          status: true
        }
      });
      
      if (!suscripcion) {
        return res.status(404).json({
          success: false,
          error: 'No tienes una suscripción activa'
        });
      }
      
      // Verificar si ya existe una solicitud pendiente
      const solicitudExistente = await SolicitudCancelacion.findOne({
        where: {
          usuario_id: userId,
          suscripcion_id: suscripcion.id,
          estado: 'pendiente'
        }
      });
      
      if (solicitudExistente) {
        return res.status(400).json({
          success: false,
          error: 'Ya tienes una solicitud de cancelación pendiente'
        });
      }
      
      // Crear solicitud de cancelación
      const solicitud = await SolicitudCancelacion.create({
        usuario_id: userId,
        suscripcion_id: suscripcion.id,
        motivo: motivo.trim(),
        estado: 'pendiente',
        fecha_solicitud: new Date()
      });
      
      res.json({
        success: true,
        message: 'Solicitud de cancelación enviada. Un administrador la revisará pronto.',
        data: {
          id: solicitud.id,
          estado: solicitud.estado,
          fecha_solicitud: solicitud.fecha_solicitud
        }
      });
    } catch (error) {
      console.error('Error al solicitar cancelación:', error);
      res.status(500).json({
        success: false,
        error: 'Error al procesar la solicitud de cancelación'
      });
    }
  };
  
  // Obtener estado de solicitud de cancelación pendiente
  static getCancellationRequestStatus = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: 'No autenticado'
        });
      }
      
      const solicitud: any = await SolicitudCancelacion.findOne({
        where: {
          usuario_id: userId,
          estado: 'pendiente'
        },
        include: [
          {
            model: Suscripcion,
            as: 'suscripcionDeSolicitud',
            include: [
              {
                model: Plan,
                as: 'planDeSuscripcion'
              }
            ]
          }
        ],
        order: [['fecha_solicitud', 'DESC']]
      });
      
      res.json({
        success: true,
        data: solicitud ? {
          id: solicitud.id,
          motivo: solicitud.motivo,
          estado: solicitud.estado,
          fecha_solicitud: solicitud.fecha_solicitud,
          suscripcion: solicitud.suscripcionDeSolicitud ? {
            id: solicitud.suscripcionDeSolicitud.id,
            titulo: solicitud.suscripcionDeSolicitud.titulo,
            plan: solicitud.suscripcionDeSolicitud.planDeSuscripcion
          } : null
        } : null
      });
    } catch (error) {
      console.error('Error al obtener estado de solicitud:', error);
      res.status(500).json({
        success: false,
        error: 'Error al obtener estado de solicitud'
      });
    }
  };
  
  // Renovar suscripción del cliente
  static renewSubscription = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: 'No autenticado'
        });
      }
      
      // Buscar suscripción actual (activa o no)
      const suscripcionActual = await Suscripcion.findOne({
        where: {
          usuario_id: userId
        },
        include: [
          {
            model: Plan,
            as: 'planDeSuscripcion'
          }
        ],
        order: [['createdAt', 'DESC']]
      });
      
      if (!suscripcionActual || !suscripcionActual.plan_id) {
        return res.status(404).json({
          success: false,
          error: 'No se encontró una suscripción previa para renovar'
        });
      }
      
      const plan = (suscripcionActual as any).planDeSuscripcion;
      
      if (!plan) {
        return res.status(404).json({
          success: false,
          error: 'Plan no encontrado'
        });
      }
      
      // Calcular nuevas fechas
      const fechaInicio = new Date();
      const fechaFin = new Date(fechaInicio);
      fechaFin.setDate(fechaFin.getDate() + plan.duracion_dias);
      
      // Si la suscripción actual está activa, desactivarla
      if (suscripcionActual.status) {
        await suscripcionActual.update({ status: false });
      }
      
      // Crear nueva suscripción
      const nuevaSuscripcion = await Suscripcion.create({
        usuario_id: userId,
        plan_id: plan.id,
        titulo: plan.nombre,
        status: true,
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin,
        monto: plan.precio,
        estado_pago: 'aprobado',
        notas_admin: 'Renovación automática'
      });
      
      // Recargar con relaciones
      const suscripcionCompleta: any = await Suscripcion.findByPk(nuevaSuscripcion.id, {
        include: [
          {
            model: Plan,
            as: 'planDeSuscripcion'
          }
        ]
      });
      
      res.json({
        success: true,
        message: 'Suscripción renovada exitosamente',
        data: {
          id: suscripcionCompleta.id,
          titulo: suscripcionCompleta.titulo,
          status: suscripcionCompleta.status,
          fecha_inicio: suscripcionCompleta.fecha_inicio,
          fecha_fin: suscripcionCompleta.fecha_fin,
          plan: suscripcionCompleta.planDeSuscripcion
        }
      });
    } catch (error) {
      console.error('Error al renovar suscripción:', error);
      res.status(500).json({
        success: false,
        error: 'Error al renovar suscripción'
      });
    }
  };
  
  // Obtener historial de suscripciones del cliente
  static getMySubscriptionHistory = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: 'No autenticado'
        });
      }
      
      const suscripciones = await Suscripcion.findAll({
        where: {
          usuario_id: userId
        },
        include: [
          {
            model: Plan,
            as: 'planDeSuscripcion'
          }
        ],
        order: [['createdAt', 'DESC']]
      });
      
      const formattedSuscripciones = suscripciones.map((s: any) => ({
        id: s.id,
        titulo: s.titulo,
        status: s.status,
        fecha_inicio: s.fecha_inicio,
        fecha_fin: s.fecha_fin,
        monto: s.monto,
        estado_pago: s.estado_pago,
        plan: s.planDeSuscripcion || null,
        createdAt: s.createdAt
      }));
      
      res.json({
        success: true,
        data: formattedSuscripciones
      });
    } catch (error) {
      console.error('Error al obtener historial de suscripciones:', error);
      res.status(500).json({
        success: false,
        error: 'Error al obtener historial de suscripciones'
      });
    }
  };
}
