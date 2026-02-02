import { Request, Response } from 'express';
import { Notificacion } from '../models/notificacion.model.js';
import { Op } from 'sequelize';

// Obtener notificaciones del usuario (las suyas + las globales)
export const getNotificaciones = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    
    if (!userId) {
      return res.status(401).json({ success: false, message: 'No autorizado' });
    }

    const notificaciones = await Notificacion.findAll({
      where: {
        [Op.or]: [
          { usuario_id: userId },
          { usuario_id: null } // Notificaciones globales
        ]
      },
      order: [['createdAt', 'DESC']],
      limit: 50
    });

    res.json({ success: true, data: notificaciones });
  } catch (error) {
    console.error('Error obteniendo notificaciones:', error);
    res.status(500).json({ success: false, message: 'Error al obtener notificaciones' });
  }
};

// Obtener notificaciones no leídas
export const getNotificacionesNoLeidas = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;
    
    if (!userId) {
      return res.status(401).json({ success: false, message: 'No autorizado' });
    }

    const notificaciones = await Notificacion.findAll({
      where: {
        [Op.or]: [
          { usuario_id: userId },
          { usuario_id: null }
        ],
        leida: false
      },
      order: [['createdAt', 'DESC']],
      limit: 20
    });

    res.json({ success: true, data: notificaciones, count: notificaciones.length });
  } catch (error) {
    console.error('Error obteniendo notificaciones no leídas:', error);
    res.status(500).json({ success: false, message: 'Error al obtener notificaciones' });
  }
};

// Marcar notificación como leída
export const marcarLeida = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).user?.id;

    const notificacion = await Notificacion.findByPk(id);
    
    if (!notificacion) {
      return res.status(404).json({ success: false, message: 'Notificación no encontrada' });
    }

    // Verificar que sea del usuario o global
    if (notificacion.usuario_id !== null && notificacion.usuario_id !== userId) {
      return res.status(403).json({ success: false, message: 'No autorizado' });
    }

    await notificacion.update({ leida: true });

    res.json({ success: true, message: 'Notificación marcada como leída' });
  } catch (error) {
    console.error('Error marcando notificación:', error);
    res.status(500).json({ success: false, message: 'Error al actualizar notificación' });
  }
};

// Marcar todas como leídas
export const marcarTodasLeidas = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id;

    await Notificacion.update(
      { leida: true },
      {
        where: {
          [Op.or]: [
            { usuario_id: userId },
            { usuario_id: null }
          ],
          leida: false
        }
      }
    );

    res.json({ success: true, message: 'Todas las notificaciones marcadas como leídas' });
  } catch (error) {
    console.error('Error marcando notificaciones:', error);
    res.status(500).json({ success: false, message: 'Error al actualizar notificaciones' });
  }
};

// Crear notificación (para admin)
export const crearNotificacion = async (req: Request, res: Response) => {
  try {
    const { usuario_id, tipo, titulo, mensaje, contenido_id, contenido_tipo, imagen } = req.body;

    const notificacion = await Notificacion.create({
      usuario_id: usuario_id || null,
      tipo: tipo || 'sistema',
      titulo,
      mensaje,
      contenido_id,
      contenido_tipo,
      imagen,
      leida: false
    });

    res.status(201).json({ success: true, data: notificacion });
  } catch (error) {
    console.error('Error creando notificación:', error);
    res.status(500).json({ success: false, message: 'Error al crear notificación' });
  }
};

// Función helper para crear notificación de nuevo contenido (usada internamente)
export const crearNotificacionNuevoContenido = async (
  contenidoId: number,
  contenidoTipo: 'pelicula' | 'serie',
  titulo: string,
  imagen?: string
) => {
  try {
    await Notificacion.create({
      usuario_id: null, // Para todos los usuarios
      tipo: 'nuevo_contenido',
      titulo: `🎬 ¡Nuevo contenido disponible!`,
      mensaje: `Se ha agregado "${titulo}" a nuestro catálogo. ¡No te lo pierdas!`,
      contenido_id: contenidoId,
      contenido_tipo: contenidoTipo,
      imagen,
      leida: false
    });
    console.log(`Notificación creada para nuevo contenido: ${titulo}`);
  } catch (error) {
    console.error('Error creando notificación de contenido:', error);
  }
};

export default {
  getNotificaciones,
  getNotificacionesNoLeidas,
  marcarLeida,
  marcarTodasLeidas,
  crearNotificacion,
  crearNotificacionNuevoContenido
};
