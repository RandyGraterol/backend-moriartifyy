import { Response } from 'express';
import { Usuario, Suscripcion, Plan, SolicitudCancelacion } from '@models/index.js';
import { AuthRequest } from '@middlewares/auth.js';

export class SolicitudCancelacionController {
  
  // Obtener todas las solicitudes de cancelación (Admin)
  static getAllRequests = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      const { estado, page = 1, limit = 10 } = req.query;
      
      const whereClause: any = {};
      if (estado && estado !== 'all') {
        whereClause.estado = estado;
      }
      
      const offset = (Number(page) - 1) * Number(limit);
      
      const { count, rows: solicitudes } = await SolicitudCancelacion.findAndCountAll({
        where: whereClause,
        include: [
          {
            model: Usuario,
            as: 'usuarioDeSolicitud',
            attributes: ['id', 'nombre', 'apellido', 'correo', 'perfil']
          },
          {
            model: Suscripcion,
            as: 'suscripcionDeSolicitud',
            include: [
              {
                model: Plan,
                as: 'planDeSuscripcion'
              }
            ]
          },
          {
            model: Usuario,
            as: 'adminDeSolicitud',
            attributes: ['id', 'nombre', 'apellido']
          }
        ],
        order: [
          ['estado', 'ASC'], // Pendientes primero
          ['fecha_solicitud', 'DESC']
        ],
        limit: Number(limit),
        offset
      });
      
      const formattedSolicitudes = solicitudes.map((s: any) => ({
        id: s.id,
        motivo: s.motivo,
        estado: s.estado,
        notas_admin: s.notas_admin,
        fecha_solicitud: s.fecha_solicitud,
        fecha_respuesta: s.fecha_respuesta,
        usuario: s.usuarioDeSolicitud ? {
          id: s.usuarioDeSolicitud.id,
          nombre: s.usuarioDeSolicitud.nombre,
          apellido: s.usuarioDeSolicitud.apellido,
          correo: s.usuarioDeSolicitud.correo,
          perfil: s.usuarioDeSolicitud.perfil
        } : null,
        suscripcion: s.suscripcionDeSolicitud ? {
          id: s.suscripcionDeSolicitud.id,
          titulo: s.suscripcionDeSolicitud.titulo,
          status: s.suscripcionDeSolicitud.status,
          fecha_inicio: s.suscripcionDeSolicitud.fecha_inicio,
          fecha_fin: s.suscripcionDeSolicitud.fecha_fin,
          plan: s.suscripcionDeSolicitud.planDeSuscripcion
        } : null,
        admin: s.adminDeSolicitud ? {
          id: s.adminDeSolicitud.id,
          nombre: `${s.adminDeSolicitud.nombre} ${s.adminDeSolicitud.apellido}`
        } : null
      }));
      
      res.json({
        success: true,
        data: formattedSolicitudes,
        pagination: {
          total: count,
          page: Number(page),
          limit: Number(limit),
          totalPages: Math.ceil(count / Number(limit))
        }
      });
    } catch (error) {
      console.error('Error al obtener solicitudes:', error);
      res.status(500).json({
        success: false,
        error: 'Error al obtener solicitudes de cancelación'
      });
    }
  };
  
  // Obtener conteo de solicitudes pendientes (Admin)
  static getPendingCount = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      const count = await SolicitudCancelacion.count({
        where: { estado: 'pendiente' }
      });
      
      res.json({
        success: true,
        data: { count }
      });
    } catch (error) {
      console.error('Error al obtener conteo:', error);
      res.status(500).json({
        success: false,
        error: 'Error al obtener conteo de solicitudes'
      });
    }
  };
  
  // Aprobar solicitud de cancelación (Admin)
  static approveRequest = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const { notas_admin } = req.body;
      const adminId = req.user?.id;
      
      const solicitud = await SolicitudCancelacion.findByPk(id, {
        include: [
          {
            model: Suscripcion,
            as: 'suscripcionDeSolicitud'
          }
        ]
      });
      
      if (!solicitud) {
        return res.status(404).json({
          success: false,
          error: 'Solicitud no encontrada'
        });
      }
      
      if (solicitud.estado !== 'pendiente') {
        return res.status(400).json({
          success: false,
          error: 'Esta solicitud ya fue procesada'
        });
      }
      
      // Cancelar la suscripción
      const suscripcion = (solicitud as any).suscripcionDeSolicitud;
      if (suscripcion) {
        await suscripcion.update({
          status: false,
          notas_admin: `Cancelada por solicitud del usuario. ${notas_admin || ''}`
        });
      }
      
      // Actualizar la solicitud
      await solicitud.update({
        estado: 'aprobada',
        notas_admin: notas_admin || 'Solicitud aprobada',
        fecha_respuesta: new Date(),
        admin_id: adminId
      });
      
      res.json({
        success: true,
        message: 'Solicitud aprobada y suscripción cancelada exitosamente'
      });
    } catch (error) {
      console.error('Error al aprobar solicitud:', error);
      res.status(500).json({
        success: false,
        error: 'Error al aprobar la solicitud'
      });
    }
  };
  
  // Rechazar solicitud de cancelación (Admin)
  static rejectRequest = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const { notas_admin } = req.body;
      const adminId = req.user?.id;
      
      if (!notas_admin || notas_admin.trim() === '') {
        return res.status(400).json({
          success: false,
          error: 'Debes indicar el motivo del rechazo'
        });
      }
      
      const solicitud = await SolicitudCancelacion.findByPk(id);
      
      if (!solicitud) {
        return res.status(404).json({
          success: false,
          error: 'Solicitud no encontrada'
        });
      }
      
      if (solicitud.estado !== 'pendiente') {
        return res.status(400).json({
          success: false,
          error: 'Esta solicitud ya fue procesada'
        });
      }
      
      // Actualizar la solicitud
      await solicitud.update({
        estado: 'rechazada',
        notas_admin: notas_admin.trim(),
        fecha_respuesta: new Date(),
        admin_id: adminId
      });
      
      res.json({
        success: true,
        message: 'Solicitud rechazada exitosamente'
      });
    } catch (error) {
      console.error('Error al rechazar solicitud:', error);
      res.status(500).json({
        success: false,
        error: 'Error al rechazar la solicitud'
      });
    }
  };
  
  // Obtener detalle de una solicitud (Admin)
  static getRequestById = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      
      const solicitud: any = await SolicitudCancelacion.findByPk(id, {
        include: [
          {
            model: Usuario,
            as: 'usuarioDeSolicitud',
            attributes: ['id', 'nombre', 'apellido', 'correo', 'perfil', 'telefono', 'cedula']
          },
          {
            model: Suscripcion,
            as: 'suscripcionDeSolicitud',
            include: [
              {
                model: Plan,
                as: 'planDeSuscripcion'
              }
            ]
          },
          {
            model: Usuario,
            as: 'adminDeSolicitud',
            attributes: ['id', 'nombre', 'apellido']
          }
        ]
      });
      
      if (!solicitud) {
        return res.status(404).json({
          success: false,
          error: 'Solicitud no encontrada'
        });
      }
      
      res.json({
        success: true,
        data: {
          id: solicitud.id,
          motivo: solicitud.motivo,
          estado: solicitud.estado,
          notas_admin: solicitud.notas_admin,
          fecha_solicitud: solicitud.fecha_solicitud,
          fecha_respuesta: solicitud.fecha_respuesta,
          usuario: solicitud.usuarioDeSolicitud,
          suscripcion: solicitud.suscripcionDeSolicitud,
          admin: solicitud.adminDeSolicitud
        }
      });
    } catch (error) {
      console.error('Error al obtener solicitud:', error);
      res.status(500).json({
        success: false,
        error: 'Error al obtener la solicitud'
      });
    }
  };
}
