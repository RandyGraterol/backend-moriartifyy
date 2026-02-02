/**
 * Tickets Controller
 * Gestión de tickets de soporte para operadores
 */

import { Request, Response } from 'express';
import { Ticket } from '../models/ticket.model.js';
import { Usuario } from '../models/user.model.js';
import { Op, fn, col } from 'sequelize';

export class TicketsController {
  /**
   * Obtener todos los tickets con filtros
   */
  static async getAll(req: Request, res: Response) {
    try {
      const { estado, prioridad, categoria, search, page = 1, limit = 20 } = req.query;
      
      const where: any = {};
      
      if (estado && estado !== 'all') {
        where.estado = estado;
      }
      if (prioridad && prioridad !== 'all') {
        where.prioridad = prioridad;
      }
      if (categoria && categoria !== 'all') {
        where.categoria = categoria;
      }
      if (search) {
        where[Op.or] = [
          { asunto: { [Op.like]: `%${search}%` } },
          { mensaje: { [Op.like]: `%${search}%` } }
        ];
      }

      const offset = (Number(page) - 1) * Number(limit);
      
      const { count, rows: tickets } = await Ticket.findAndCountAll({
        where,
        order: [
          ['prioridad', 'DESC'],
          ['createdAt', 'DESC']
        ],
        limit: Number(limit),
        offset,
      });

      // Obtener información de usuarios
      const userIds = [...new Set(tickets.map(t => t.usuario_id))];
      const operadorIds = [...new Set(tickets.filter(t => t.operador_id).map(t => t.operador_id))];
      
      const usuarios = await Usuario.findAll({
        where: { id: { [Op.in]: [...userIds, ...operadorIds] } },
        attributes: ['id', 'nombre', 'apellido', 'correo']
      });

      const usuariosMap = new Map(usuarios.map(u => [u.id, u]));

      const ticketsConUsuarios = tickets.map(ticket => {
        const ticketData = ticket.toJSON();
        const usuario = usuariosMap.get(ticket.usuario_id);
        const operador = ticket.operador_id ? usuariosMap.get(ticket.operador_id) : null;
        
        return {
          ...ticketData,
          usuario: usuario ? {
            id: usuario.id,
            nombre: `${usuario.nombre} ${usuario.apellido}`,
            correo: usuario.correo
          } : null,
          operador: operador ? {
            id: operador.id,
            nombre: `${operador.nombre} ${operador.apellido}`
          } : null
        };
      });

      res.json({
        success: true,
        data: ticketsConUsuarios,
        pagination: {
          total: count,
          page: Number(page),
          limit: Number(limit),
          totalPages: Math.ceil(count / Number(limit))
        }
      });
    } catch (error) {
      console.error('Error getting tickets:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener tickets'
      });
    }
  }

  /**
   * Obtener un ticket por ID
   */
  static async getById(req: Request, res: Response) {
    try {
      const { id } = req.params;
      
      const ticket = await Ticket.findByPk(id);
      
      if (!ticket) {
        return res.status(404).json({
          success: false,
          message: 'Ticket no encontrado'
        });
      }

      // Obtener usuario y operador
      const usuario = await Usuario.findByPk(ticket.usuario_id, {
        attributes: ['id', 'nombre', 'apellido', 'correo']
      });
      
      let operador = null;
      if (ticket.operador_id) {
        operador = await Usuario.findByPk(ticket.operador_id, {
          attributes: ['id', 'nombre', 'apellido']
        });
      }

      res.json({
        success: true,
        data: {
          ...ticket.toJSON(),
          usuario: usuario ? {
            id: usuario.id,
            nombre: `${usuario.nombre} ${usuario.apellido}`,
            correo: usuario.correo
          } : null,
          operador: operador ? {
            id: operador.id,
            nombre: `${operador.nombre} ${operador.apellido}`
          } : null
        }
      });
    } catch (error) {
      console.error('Error getting ticket:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener ticket'
      });
    }
  }

  /**
   * Crear un nuevo ticket (para clientes)
   */
  static async create(req: Request, res: Response) {
    try {
      const { asunto, mensaje, categoria, prioridad } = req.body;
      const usuario_id = (req as any).user?.id;

      if (!usuario_id) {
        return res.status(401).json({
          success: false,
          message: 'Usuario no autenticado'
        });
      }

      if (!asunto || !mensaje) {
        return res.status(400).json({
          success: false,
          message: 'Asunto y mensaje son requeridos'
        });
      }

      const ticket = await Ticket.create({
        usuario_id,
        asunto,
        mensaje,
        categoria: categoria || 'otro',
        prioridad: prioridad || 'media',
        estado: 'abierto'
      });

      res.status(201).json({
        success: true,
        message: 'Ticket creado exitosamente',
        data: ticket
      });
    } catch (error) {
      console.error('Error creating ticket:', error);
      res.status(500).json({
        success: false,
        message: 'Error al crear ticket'
      });
    }
  }

  /**
   * Actualizar estado de un ticket (para operadores)
   */
  static async updateStatus(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { estado, respuesta } = req.body;
      const operador_id = (req as any).user?.id;

      const ticket = await Ticket.findByPk(id);
      
      if (!ticket) {
        return res.status(404).json({
          success: false,
          message: 'Ticket no encontrado'
        });
      }

      const updateData: any = { estado };
      
      if (operador_id && !ticket.operador_id) {
        updateData.operador_id = operador_id;
      }
      
      if (respuesta) {
        updateData.respuesta = respuesta;
        updateData.fecha_respuesta = new Date();
      }

      await ticket.update(updateData);

      res.json({
        success: true,
        message: 'Ticket actualizado exitosamente',
        data: ticket
      });
    } catch (error) {
      console.error('Error updating ticket:', error);
      res.status(500).json({
        success: false,
        message: 'Error al actualizar ticket'
      });
    }
  }

  /**
   * Responder a un ticket
   */
  static async respond(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const { respuesta, estado } = req.body;
      const operador_id = (req as any).user?.id;

      if (!respuesta) {
        return res.status(400).json({
          success: false,
          message: 'La respuesta es requerida'
        });
      }

      const ticket = await Ticket.findByPk(id);
      
      if (!ticket) {
        return res.status(404).json({
          success: false,
          message: 'Ticket no encontrado'
        });
      }

      await ticket.update({
        respuesta,
        fecha_respuesta: new Date(),
        operador_id: ticket.operador_id || operador_id,
        estado: estado || 'en_progreso'
      });

      res.json({
        success: true,
        message: 'Respuesta enviada exitosamente',
        data: ticket
      });
    } catch (error) {
      console.error('Error responding to ticket:', error);
      res.status(500).json({
        success: false,
        message: 'Error al responder ticket'
      });
    }
  }

  /**
   * Eliminar un ticket
   */
  static async delete(req: Request, res: Response) {
    try {
      const { id } = req.params;

      const ticket = await Ticket.findByPk(id);
      
      if (!ticket) {
        return res.status(404).json({
          success: false,
          message: 'Ticket no encontrado'
        });
      }

      await ticket.destroy();

      res.json({
        success: true,
        message: 'Ticket eliminado exitosamente'
      });
    } catch (error) {
      console.error('Error deleting ticket:', error);
      res.status(500).json({
        success: false,
        message: 'Error al eliminar ticket'
      });
    }
  }

  /**
   * Obtener estadísticas de tickets
   */
  static async getStats(req: Request, res: Response) {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const [
        totalTickets,
        ticketsAbiertos,
        ticketsEnProgreso,
        ticketsResueltos,
        ticketsCerrados,
        ticketsHoy,
        ticketsCriticos,
        resueltosHoy
      ] = await Promise.all([
        Ticket.count(),
        Ticket.count({ where: { estado: 'abierto' } }),
        Ticket.count({ where: { estado: 'en_progreso' } }),
        Ticket.count({ where: { estado: 'resuelto' } }),
        Ticket.count({ where: { estado: 'cerrado' } }),
        Ticket.count({ where: { createdAt: { [Op.gte]: today } } }),
        Ticket.count({ where: { prioridad: 'critica', estado: { [Op.in]: ['abierto', 'en_progreso'] } } }),
        Ticket.count({ 
          where: { 
            estado: 'resuelto',
            updatedAt: { [Op.gte]: today }
          } 
        })
      ]);

      // Tickets por categoría
      const ticketsPorCategoria = await Ticket.findAll({
        attributes: [
          'categoria',
          [fn('COUNT', col('id')), 'count']
        ],
        group: ['categoria'],
        raw: true
      });

      // Tickets por prioridad
      const ticketsPorPrioridad = await Ticket.findAll({
        attributes: [
          'prioridad',
          [fn('COUNT', col('id')), 'count']
        ],
        group: ['prioridad'],
        raw: true
      });

      res.json({
        success: true,
        data: {
          totales: {
            total: totalTickets,
            abiertos: ticketsAbiertos,
            enProgreso: ticketsEnProgreso,
            resueltos: ticketsResueltos,
            cerrados: ticketsCerrados
          },
          hoy: {
            nuevos: ticketsHoy,
            resueltos: resueltosHoy
          },
          criticos: ticketsCriticos,
          porCategoria: ticketsPorCategoria,
          porPrioridad: ticketsPorPrioridad
        }
      });
    } catch (error) {
      console.error('Error getting ticket stats:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener estadísticas de tickets'
      });
    }
  }
}
