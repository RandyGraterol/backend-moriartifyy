import { Request, Response } from 'express';
import { Trailer } from '../models/trailer.model.js';
import { isValidYouTubeUrl } from '../utils/youtube.js';

/**
 * Controller para gestionar trailers de YouTube
 * 
 * Este controlador maneja todas las operaciones CRUD para trailers,
 * incluyendo la gestión de trailers destacados en el hero header.
 */
export class TrailersController {
  /**
   * GET /api/trailers/featured
   * Obtiene los trailers destacados ordenados por featured_order
   * 
   * Query params:
   * - limit: número máximo de trailers a retornar (default: 10)
   */
  static getFeaturedTrailers = async (req: Request, res: Response): Promise<void> => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      
      const trailers = await Trailer.findAll({
        where: { is_featured: true },
        order: [['featured_order', 'ASC']],
        limit
      });
      
      res.json({ 
        success: true, 
        data: trailers 
      });
    } catch (error) {
      console.error('Error al obtener trailers destacados:', error);
      res.status(500).json({
        success: false,
        error: 'Error al obtener trailers destacados'
      });
    }
  };

  /**
   * GET /api/trailers/most-viewed
   * Obtiene los trailers más vistos basado en visualizaciones
   * 
   * Query params:
   * - limit: número máximo de trailers a retornar (default: 10)
   * 
   * Nota: Por ahora retorna trailers destacados ordenados por featured_order
   * TODO: Implementar conteo real de visualizaciones cuando esté disponible
   */
  static getMostViewed = async (req: Request, res: Response): Promise<void> => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      
      // Por ahora, usar trailers destacados como "más vistos"
      // En el futuro, esto debería hacer JOIN con tabla de visualizaciones
      const trailers = await Trailer.findAll({
        where: { is_featured: true },
        order: [['featured_order', 'ASC']],
        limit
      });
      
      res.json({ 
        success: true, 
        data: trailers 
      });
    } catch (error) {
      console.error('Error al obtener trailers más vistos:', error);
      res.status(500).json({
        success: false,
        error: 'Error al obtener trailers más vistos'
      });
    }
  };

  /**
   * GET /api/trailers/random
   * Obtiene trailers aleatorios de la base de datos
   * 
   * Query params:
   * - limit: número máximo de trailers a retornar (default: 5)
   */
  static getRandom = async (req: Request, res: Response): Promise<void> => {
    try {
      const limit = parseInt(req.query.limit as string) || 5;
      
      // Obtener trailers aleatorios usando ORDER BY RANDOM()
      // Sequelize usa RANDOM() para SQLite/PostgreSQL y RAND() para MySQL
      const trailers = await Trailer.findAll({
        order: Trailer.sequelize!.random(),
        limit
      });
      
      res.json({ 
        success: true, 
        data: trailers 
      });
    } catch (error) {
      console.error('Error al obtener trailers aleatorios:', error);
      res.status(500).json({
        success: false,
        error: 'Error al obtener trailers aleatorios'
      });
    }
  };

  /**
   * GET /api/trailers
   * Obtiene todos los trailers (para panel admin)
   * Requiere autenticación de administrador
   */
  static getAllTrailers = async (req: Request, res: Response): Promise<void> => {
    try {
      const trailers = await Trailer.findAll({
        order: [
          ['is_featured', 'DESC'],
          ['featured_order', 'ASC'],
          ['createdAt', 'DESC']
        ]
      });
      
      res.json({ 
        success: true, 
        data: trailers 
      });
    } catch (error) {
      console.error('Error al obtener trailers:', error);
      res.status(500).json({
        success: false,
        error: 'Error al obtener trailers'
      });
    }
  };

  /**
   * GET /api/trailers/:id
   * Obtiene un trailer por ID
   */
  static getTrailerById = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      
      const trailer = await Trailer.findByPk(id);
      
      if (!trailer) {
        res.status(404).json({
          success: false,
          error: 'Trailer no encontrado'
        });
        return;
      }
      
      res.json({ 
        success: true, 
        data: trailer 
      });
    } catch (error) {
      console.error('Error al obtener trailer:', error);
      res.status(500).json({
        success: false,
        error: 'Error al obtener trailer'
      });
    }
  };

  /**
   * POST /api/trailers
   * Crea un nuevo trailer
   * Requiere autenticación de administrador
   */
  static createTrailer = async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        titulo,
        descripcion,
        portada,
        trailer_url,
        categoria,
        anio,
        duracion,
        puntuacion,
        is_featured
      } = req.body;

      // Validar campos requeridos
      if (!titulo || !portada || !trailer_url) {
        res.status(400).json({
          success: false,
          error: 'Los campos titulo, portada y trailer_url son requeridos'
        });
        return;
      }

      // Validar URL de YouTube
      if (!isValidYouTubeUrl(trailer_url)) {
        res.status(400).json({
          success: false,
          error: 'URL de YouTube inválida'
        });
        return;
      }

      // Si se marca como destacado, validar límite de 10
      if (is_featured !== false) {
        const count = await Trailer.count({ where: { is_featured: true } });
        if (count >= 10) {
          res.status(400).json({
            success: false,
            error: 'Máximo 10 trailers destacados permitidos'
          });
          return;
        }

        // Crear trailer con orden siguiente
        const trailer = await Trailer.create({
          titulo,
          descripcion,
          portada,
          trailer_url,
          categoria,
          anio,
          duracion,
          puntuacion,
          is_featured: true,
          featured_order: count + 1
        });

        res.status(201).json({ 
          success: true, 
          data: trailer 
        });
      } else {
        // Crear trailer no destacado
        const trailer = await Trailer.create({
          titulo,
          descripcion,
          portada,
          trailer_url,
          categoria,
          anio,
          duracion,
          puntuacion,
          is_featured: false,
          featured_order: 0
        });

        res.status(201).json({ 
          success: true, 
          data: trailer 
        });
      }
    } catch (error) {
      console.error('Error al crear trailer:', error);
      res.status(500).json({
        success: false,
        error: 'Error al crear trailer'
      });
    }
  };

  /**
   * PUT /api/trailers/:id
   * Actualiza un trailer existente
   * Requiere autenticación de administrador
   */
  static updateTrailer = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const {
        titulo,
        descripcion,
        portada,
        trailer_url,
        categoria,
        anio,
        duracion,
        puntuacion
      } = req.body;

      // Validar URL de YouTube si se proporciona
      if (trailer_url && !isValidYouTubeUrl(trailer_url)) {
        res.status(400).json({
          success: false,
          error: 'URL de YouTube inválida'
        });
        return;
      }

      const trailer = await Trailer.findByPk(id);

      if (!trailer) {
        res.status(404).json({
          success: false,
          error: 'Trailer no encontrado'
        });
        return;
      }

      // Actualizar campos
      await trailer.update({
        titulo: titulo !== undefined ? titulo : trailer.titulo,
        descripcion: descripcion !== undefined ? descripcion : trailer.descripcion,
        portada: portada !== undefined ? portada : trailer.portada,
        trailer_url: trailer_url !== undefined ? trailer_url : trailer.trailer_url,
        categoria: categoria !== undefined ? categoria : trailer.categoria,
        anio: anio !== undefined ? anio : trailer.anio,
        duracion: duracion !== undefined ? duracion : trailer.duracion,
        puntuacion: puntuacion !== undefined ? puntuacion : trailer.puntuacion
      });

      res.json({ 
        success: true, 
        data: trailer 
      });
    } catch (error) {
      console.error('Error al actualizar trailer:', error);
      res.status(500).json({
        success: false,
        error: 'Error al actualizar trailer'
      });
    }
  };

  /**
   * DELETE /api/trailers/:id
   * Elimina un trailer
   * Requiere autenticación de administrador
   */
  static deleteTrailer = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      const trailer = await Trailer.findByPk(id);

      if (!trailer) {
        res.status(404).json({
          success: false,
          error: 'Trailer no encontrado'
        });
        return;
      }

      const wasFeatured = trailer.is_featured;

      await trailer.destroy();

      // Si era destacado, reordenar los restantes
      if (wasFeatured) {
        await TrailersController.reorderFeaturedTrailers();
      }

      res.json({ 
        success: true, 
        message: 'Trailer eliminado exitosamente' 
      });
    } catch (error) {
      console.error('Error al eliminar trailer:', error);
      res.status(500).json({
        success: false,
        error: 'Error al eliminar trailer'
      });
    }
  };

  /**
   * PUT /api/trailers/order
   * Actualiza el orden de los trailers destacados
   * Requiere autenticación de administrador
   * 
   * Body: { items: [{ id: number, order: number }] }
   */
  static updateOrder = async (req: Request, res: Response): Promise<void> => {
    try {
      const { items } = req.body;

      if (!Array.isArray(items)) {
        res.status(400).json({
          success: false,
          error: 'Se requiere un array de items con { id, order }'
        });
        return;
      }

      // Actualizar el orden de cada trailer
      for (const item of items) {
        if (!item.id || item.order === undefined) {
          continue;
        }

        await Trailer.update(
          { featured_order: item.order },
          { where: { id: item.id } }
        );
      }

      res.json({ 
        success: true,
        message: 'Orden actualizado exitosamente'
      });
    } catch (error) {
      console.error('Error al actualizar orden:', error);
      res.status(500).json({
        success: false,
        error: 'Error al actualizar orden'
      });
    }
  };

  /**
   * PATCH /api/trailers/:id/toggle-featured
   * Alterna el estado destacado de un trailer
   * Requiere autenticación de administrador
   */
  static toggleFeatured = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;

      const trailer = await Trailer.findByPk(id);

      if (!trailer) {
        res.status(404).json({
          success: false,
          error: 'Trailer no encontrado'
        });
        return;
      }

      if (!trailer.is_featured) {
        // Marcar como destacado
        const count = await Trailer.count({ where: { is_featured: true } });
        
        if (count >= 10) {
          res.status(400).json({
            success: false,
            error: 'Máximo 10 trailers destacados permitidos'
          });
          return;
        }

        await trailer.update({
          is_featured: true,
          featured_order: count + 1
        });
      } else {
        // Quitar de destacados
        await trailer.update({
          is_featured: false,
          featured_order: 0
        });

        // Reordenar los restantes
        await TrailersController.reorderFeaturedTrailers();
      }

      res.json({ 
        success: true, 
        data: trailer 
      });
    } catch (error) {
      console.error('Error al alternar estado destacado:', error);
      res.status(500).json({
        success: false,
        error: 'Error al alternar estado destacado'
      });
    }
  };

  /**
   * Función auxiliar para reordenar trailers destacados
   * Asigna orden secuencial (1, 2, 3...) a todos los trailers destacados
   */
  static reorderFeaturedTrailers = async (): Promise<void> => {
    const trailers = await Trailer.findAll({
      where: { is_featured: true },
      order: [['featured_order', 'ASC']]
    });

    for (let i = 0; i < trailers.length; i++) {
      await trailers[i].update({ featured_order: i + 1 });
    }
  };
}
