/**
 * Operator Controller
 * Estadísticas y funcionalidades específicas para operadores
 */

import { Request, Response } from 'express';
import { Usuario } from '../models/user.model.js';
import { Sesion } from '../models/sesion.model.js';
import { Suscripcion } from '../models/suscripcion.model.js';
import { Visualizacion } from '../models/visualizacion.model.js';
import { Pelicula } from '../models/pelicula.model.js';
import { Serie } from '../models/series.model.js';
import { Ticket } from '../models/ticket.model.js';
import { Op, fn, col } from 'sequelize';

export class OperatorController {
  /**
   * Obtener estadísticas del dashboard de operador
   */
  static async getDashboardStats(req: Request, res: Response) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

      // Estadísticas de tickets
      const [
        ticketsPendientes,
        ticketsEnProgreso,
        ticketsResueltosHoy,
        ticketsCriticos
      ] = await Promise.all([
        Ticket.count({ where: { estado: 'abierto' } }),
        Ticket.count({ where: { estado: 'en_progreso' } }),
        Ticket.count({ 
          where: { 
            estado: 'resuelto',
            updatedAt: { [Op.gte]: today }
          } 
        }),
        Ticket.count({ 
          where: { 
            prioridad: 'critica',
            estado: { [Op.in]: ['abierto', 'en_progreso'] }
          } 
        })
      ]);

      // Usuarios online
      const usuariosOnline = await Sesion.count({
        where: {
          ultimo_acceso: { [Op.gte]: fiveMinutesAgo }
        },
        distinct: true,
        col: 'usuario_id'
      });

      // Total usuarios activos (con sesión en últimos 30 días)
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const usuariosActivos = await Sesion.count({
        where: {
          ultimo_acceso: { [Op.gte]: thirtyDaysAgo }
        },
        distinct: true,
        col: 'usuario_id'
      });

      // Visualizaciones hoy
      const visualizacionesHoy = await Visualizacion.count({
        where: {
          createdAt: { [Op.gte]: today }
        }
      });

      // Suscripciones activas
      const suscripcionesActivas = await Suscripcion.count({
        where: { status: true }
      });

      // Contenido total
      const [totalPeliculas, totalSeries] = await Promise.all([
        Pelicula.count(),
        Serie.count()
      ]);

      res.json({
        success: true,
        data: {
          tickets: {
            pendientes: ticketsPendientes,
            enProgreso: ticketsEnProgreso,
            resueltosHoy: ticketsResueltosHoy,
            criticos: ticketsCriticos
          },
          usuarios: {
            online: usuariosOnline,
            activos: usuariosActivos
          },
          actividad: {
            visualizacionesHoy,
            suscripcionesActivas
          },
          contenido: {
            peliculas: totalPeliculas,
            series: totalSeries,
            total: totalPeliculas + totalSeries
          }
        }
      });
    } catch (error) {
      console.error('Error getting operator dashboard stats:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener estadísticas'
      });
    }
  }

  /**
   * Obtener usuarios con filtros (para operadores)
   */
  static async getUsers(req: Request, res: Response) {
    try {
      const { search, tipo_user, status, page = 1, limit = 20 } = req.query;
      
      const where: any = {};
      
      // Operadores solo pueden ver clientes
      where.tipo_user = 'cliente';
      
      if (status !== undefined && status !== 'all') {
        where.status = status === 'true';
      }
      
      if (search) {
        where[Op.or] = [
          { nombre: { [Op.like]: `%${search}%` } },
          { apellido: { [Op.like]: `%${search}%` } },
          { correo: { [Op.like]: `%${search}%` } },
          { cedula: { [Op.like]: `%${search}%` } }
        ];
      }

      const offset = (Number(page) - 1) * Number(limit);

      const { count, rows: usuarios } = await Usuario.findAndCountAll({
        where,
        attributes: ['id', 'nombre', 'apellido', 'correo', 'cedula', 'telefono', 'status', 'ultimo_acceso', 'createdAt'],
        order: [['createdAt', 'DESC']],
        limit: Number(limit),
        offset
      });

      // Obtener suscripciones activas de los usuarios
      const userIds = usuarios.map(u => u.id);
      const suscripciones = await Suscripcion.findAll({
        where: {
          usuario_id: { [Op.in]: userIds },
          status: true
        },
        attributes: ['usuario_id', 'plan_id', 'fecha_fin']
      });

      const suscripcionesMap = new Map(suscripciones.map(s => [s.usuario_id, s]));

      const usuariosConSuscripcion = usuarios.map(u => ({
        ...u.toJSON(),
        suscripcionActiva: suscripcionesMap.get(u.id) || null
      }));

      res.json({
        success: true,
        data: usuariosConSuscripcion,
        pagination: {
          total: count,
          page: Number(page),
          limit: Number(limit),
          totalPages: Math.ceil(count / Number(limit))
        }
      });
    } catch (error) {
      console.error('Error getting users:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener usuarios'
      });
    }
  }

  /**
   * Obtener detalle de un usuario
   */
  static async getUserDetail(req: Request, res: Response) {
    try {
      const { id } = req.params;

      const usuario = await Usuario.findByPk(id, {
        attributes: { exclude: ['password'] }
      });

      if (!usuario) {
        return res.status(404).json({
          success: false,
          message: 'Usuario no encontrado'
        });
      }

      // Obtener suscripciones del usuario
      const suscripciones = await Suscripcion.findAll({
        where: { usuario_id: id },
        order: [['createdAt', 'DESC']],
        limit: 5
      });

      // Obtener sesiones recientes
      const sesiones = await Sesion.findAll({
        where: { usuario_id: id },
        order: [['ultimo_acceso', 'DESC']],
        limit: 5
      });

      // Obtener visualizaciones recientes
      const visualizaciones = await Visualizacion.count({
        where: { usuario_id: id }
      });

      // Obtener tickets del usuario
      const tickets = await Ticket.findAll({
        where: { usuario_id: id },
        order: [['createdAt', 'DESC']],
        limit: 5
      });

      res.json({
        success: true,
        data: {
          usuario: usuario.toJSON(),
          suscripciones,
          sesiones,
          totalVisualizaciones: visualizaciones,
          tickets
        }
      });
    } catch (error) {
      console.error('Error getting user detail:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener detalle del usuario'
      });
    }
  }

  /**
   * Activar/Desactivar usuario
   */
  static async toggleUserStatus(req: Request, res: Response) {
    try {
      const { id } = req.params;

      const usuario = await Usuario.findByPk(id);

      if (!usuario) {
        return res.status(404).json({
          success: false,
          message: 'Usuario no encontrado'
        });
      }

      // Operadores solo pueden modificar clientes
      if (usuario.tipo_user !== 'cliente') {
        return res.status(403).json({
          success: false,
          message: 'No tienes permisos para modificar este usuario'
        });
      }

      await usuario.update({ status: !usuario.status });

      res.json({
        success: true,
        message: `Usuario ${usuario.status ? 'activado' : 'desactivado'} exitosamente`,
        data: { status: usuario.status }
      });
    } catch (error) {
      console.error('Error toggling user status:', error);
      res.status(500).json({
        success: false,
        message: 'Error al cambiar estado del usuario'
      });
    }
  }

  /**
   * Obtener actividad reciente del sistema
   */
  static async getRecentActivity(req: Request, res: Response) {
    try {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

      // Visualizaciones recientes
      const visualizacionesRecientes = await Visualizacion.findAll({
        where: {
          createdAt: { [Op.gte]: oneHourAgo }
        },
        order: [['createdAt', 'DESC']],
        limit: 10
      });

      // Sesiones recientes
      const sesionesRecientes = await Sesion.findAll({
        where: {
          ultimo_acceso: { [Op.gte]: oneHourAgo }
        },
        order: [['ultimo_acceso', 'DESC']],
        limit: 10
      });

      // Tickets recientes
      const ticketsRecientes = await Ticket.findAll({
        where: {
          createdAt: { [Op.gte]: oneHourAgo }
        },
        order: [['createdAt', 'DESC']],
        limit: 10
      });

      // Obtener nombres de usuarios
      const userIds = [
        ...visualizacionesRecientes.map(v => v.usuario_id),
        ...sesionesRecientes.map(s => s.usuario_id),
        ...ticketsRecientes.map(t => t.usuario_id)
      ];

      const usuarios = await Usuario.findAll({
        where: { id: { [Op.in]: [...new Set(userIds)] } },
        attributes: ['id', 'nombre', 'apellido']
      });

      const usuariosMap = new Map(usuarios.map(u => [u.id, `${u.nombre} ${u.apellido}`]));

      res.json({
        success: true,
        data: {
          visualizaciones: visualizacionesRecientes.map(v => ({
            ...v.toJSON(),
            usuario_nombre: usuariosMap.get(v.usuario_id) || 'Desconocido'
          })),
          sesiones: sesionesRecientes.map(s => ({
            ...s.toJSON(),
            usuario_nombre: usuariosMap.get(s.usuario_id) || 'Desconocido'
          })),
          tickets: ticketsRecientes.map(t => ({
            ...t.toJSON(),
            usuario_nombre: usuariosMap.get(t.usuario_id) || 'Desconocido'
          }))
        }
      });
    } catch (error) {
      console.error('Error getting recent activity:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener actividad reciente'
      });
    }
  }
}
