import { Router, Request, Response } from 'express';
import { Ticket } from '../models/ticket.model.js';
import { Usuario } from '../models/user.model.js';
import { verifyToken, requireRole } from '../middlewares/auth.js';

const router = Router();

// Middleware para admin u operador
const requireAdminOrOperator = [verifyToken, requireRole('admin', 'operador')];

// Crear ticket de soporte (público - no requiere auth)
router.post('/', async (req: Request, res: Response) => {
  try {
    const { nombre, email, asunto, mensaje, categoria } = req.body;

    if (!nombre || !email || !asunto || !mensaje) {
      return res.status(400).json({
        success: false,
        message: 'Todos los campos son requeridos'
      });
    }

    // Buscar si el usuario existe por email
    const usuario = await Usuario.findOne({ where: { correo: email } });

    const ticket = await Ticket.create({
      usuario_id: usuario?.id || 0,
      asunto,
      mensaje: `De: ${nombre} (${email})\n\n${mensaje}`,
      categoria: categoria || 'otro',
      estado: 'abierto',
      prioridad: 'media'
    });

    res.status(201).json({
      success: true,
      message: 'Ticket de soporte creado exitosamente. Te contactaremos pronto.',
      data: { id: ticket.id }
    });
  } catch (error) {
    console.error('Error al crear ticket:', error);
    res.status(500).json({
      success: false,
      message: 'Error al crear el ticket de soporte'
    });
  }
});

// Obtener todos los tickets (admin u operador)
router.get('/', ...requireAdminOrOperator, async (req: Request, res: Response) => {
  try {
    const { estado, categoria, prioridad } = req.query;
    
    const where: any = {};
    if (estado) where.estado = estado;
    if (categoria) where.categoria = categoria;
    if (prioridad) where.prioridad = prioridad;

    const tickets = await Ticket.findAll({
      where,
      include: [{
        model: Usuario,
        as: 'usuarioDeTicket',
        attributes: ['id', 'nombre', 'apellido', 'correo', 'telefono'],
        required: false
      }],
      order: [
        ['estado', 'ASC'],
        ['prioridad', 'DESC'],
        ['createdAt', 'DESC']
      ]
    });

    // Formatear respuesta para el frontend
    const formattedTickets = tickets.map((t: any) => ({
      ...t.toJSON(),
      usuario: t.usuarioDeTicket ? {
        id: t.usuarioDeTicket.id,
        nombre: `${t.usuarioDeTicket.nombre} ${t.usuarioDeTicket.apellido || ''}`.trim(),
        correo: t.usuarioDeTicket.correo
      } : null
    }));

    res.json({
      success: true,
      data: formattedTickets
    });
  } catch (error) {
    console.error('Error al obtener tickets:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener los tickets'
    });
  }
});

// Obtener estadísticas de tickets (admin u operador)
router.get('/stats', ...requireAdminOrOperator, async (req: Request, res: Response) => {
  try {
    const total = await Ticket.count();
    const abiertos = await Ticket.count({ where: { estado: 'abierto' } });
    const enProgreso = await Ticket.count({ where: { estado: 'en_progreso' } });
    const resueltos = await Ticket.count({ where: { estado: 'resuelto' } });
    const cerrados = await Ticket.count({ where: { estado: 'cerrado' } });

    res.json({
      success: true,
      data: {
        total,
        abiertos,
        enProgreso,
        resueltos,
        cerrados
      }
    });
  } catch (error) {
    console.error('Error al obtener estadísticas:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener estadísticas'
    });
  }
});

// Obtener un ticket específico (admin u operador)
router.get('/:id', ...requireAdminOrOperator, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const ticket = await Ticket.findByPk(id, {
      include: [{
        model: Usuario,
        as: 'usuarioDeTicket',
        attributes: ['id', 'nombre', 'apellido', 'correo', 'telefono'],
        required: false
      }]
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket no encontrado'
      });
    }

    res.json({
      success: true,
      data: ticket
    });
  } catch (error) {
    console.error('Error al obtener ticket:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener el ticket'
    });
  }
});

// Actualizar ticket (admin u operador)
router.put('/:id', ...requireAdminOrOperator, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { estado, prioridad, respuesta } = req.body;
    const adminUser = (req as any).user;

    const ticket = await Ticket.findByPk(id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket no encontrado'
      });
    }

    const updateData: any = {};
    if (estado) updateData.estado = estado;
    if (prioridad) updateData.prioridad = prioridad;
    if (respuesta) {
      updateData.respuesta = respuesta;
      updateData.fecha_respuesta = new Date();
      updateData.operador_id = adminUser.id;
    }

    await ticket.update(updateData);

    res.json({
      success: true,
      message: 'Ticket actualizado exitosamente',
      data: ticket
    });
  } catch (error) {
    console.error('Error al actualizar ticket:', error);
    res.status(500).json({
      success: false,
      message: 'Error al actualizar el ticket'
    });
  }
});

// Eliminar ticket (solo admin)
router.delete('/:id', ...requireAdminOrOperator, async (req: Request, res: Response) => {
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
    console.error('Error al eliminar ticket:', error);
    res.status(500).json({
      success: false,
      message: 'Error al eliminar el ticket'
    });
  }
});

// Cambiar estado de ticket (admin u operador)
router.patch('/:id/status', ...requireAdminOrOperator, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { estado, respuesta } = req.body;

    const ticket = await Ticket.findByPk(id);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket no encontrado'
      });
    }

    const updateData: any = {};
    if (estado) updateData.estado = estado;
    if (respuesta) {
      updateData.respuesta = respuesta;
      updateData.fecha_respuesta = new Date();
    }

    await ticket.update(updateData);

    res.json({
      success: true,
      message: 'Estado del ticket actualizado',
      data: ticket
    });
  } catch (error) {
    console.error('Error al cambiar estado del ticket:', error);
    res.status(500).json({
      success: false,
      message: 'Error al cambiar estado del ticket'
    });
  }
});

// Responder a un ticket (admin u operador)
router.post('/:id/respond', ...requireAdminOrOperator, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { respuesta, estado } = req.body;
    const operadorUser = (req as any).user;

    if (!respuesta) {
      return res.status(400).json({
        success: false,
        message: 'La respuesta es requerida'
      });
    }

    const ticket = await Ticket.findByPk(id, {
      include: [{
        model: Usuario,
        as: 'usuarioDeTicket',
        attributes: ['id', 'nombre', 'correo']
      }]
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Ticket no encontrado'
      });
    }

    await ticket.update({
      respuesta,
      estado: estado || 'en_progreso',
      fecha_respuesta: new Date(),
      operador_id: operadorUser?.id
    });

    // Recargar el ticket con las relaciones
    const ticketActualizado = await Ticket.findByPk(id, {
      include: [{
        model: Usuario,
        as: 'usuarioDeTicket',
        attributes: ['id', 'nombre', 'correo']
      }]
    });

    res.json({
      success: true,
      message: 'Respuesta enviada exitosamente',
      data: ticketActualizado
    });
  } catch (error) {
    console.error('Error al responder ticket:', error);
    res.status(500).json({
      success: false,
      message: 'Error al responder el ticket'
    });
  }
});

export default router;
