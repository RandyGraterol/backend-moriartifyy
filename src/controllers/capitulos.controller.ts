import { Request, Response } from 'express';
import { Capitulo, Serie, Categoria } from '@models/index.js';
import { AuthRequest } from '@middlewares/auth.js';

export class CapitulosController {
  static getCapitulosBySerie = async (req: Request, res: Response): Promise<any> => {
    try {
      const { serieId } = req.params;
      const capitulos = await Capitulo.findAll({
        where: { serie_id: serieId },
        include: [
          { model: Serie, as: 'serieDeCapitulo', attributes: ['id', 'titulo'] },
          { model: Categoria, as: 'categoriaDeCapitulo', attributes: ['id', 'nombre'] }
        ],
        order: [['createdAt', 'ASC']]
      });
      res.json({ data: capitulos });
    } catch (err) {
      console.error('[CapitulosController] getCapitulosBySerie', err);
      res.status(500).json({ error: 'Error al obtener capítulos' });
    }
  };

  static createCapitulo = async (req: Request, res: Response): Promise<any> => {
    try {
      const { serieId } = req.params;
      const { titulo, urlVideo, categoria_id, descripcion = '', puntuacion = 0, numero = 1, temporada = 1 } = req.body;
      if (!titulo || !urlVideo || !categoria_id) {
        return res.status(400).json({ error: 'Campos requeridos: titulo, urlVideo, categoria_id' });
      }
      const portada = req.file ? req.file.filename : 'placeholder.svg';
      const cap = await Capitulo.create({
        titulo,
        portada,
        urlVideo,
        serie_id: parseInt(serieId, 10),
        categoria_id: parseInt(categoria_id, 10),
        descripcion,
        puntuacion: parseFloat(puntuacion),
        numero: parseInt(numero, 10),
        temporada: parseInt(temporada, 10)
      });
      res.status(201).json({ message: 'Capítulo registrado', data: cap });
    } catch (err) {
      console.error('[CapitulosController] createCapitulo', err);
      res.status(500).json({ error: 'Error al registrar capítulo' });
    }
  };

  static deleteCapitulo = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const cap = await Capitulo.findByPk(id);
      if (!cap) return res.status(404).json({ error: 'Capítulo no encontrado' });
      await cap.destroy();
      res.json({ message: 'Capítulo eliminado', deletedId: id });
    } catch (err) {
      console.error('[CapitulosController] deleteCapitulo', err);
      res.status(500).json({ error: 'Error al eliminar capítulo' });
    }
  };

  /**
   * Toggle chapter premium status (admin only)
   * 
   * @route PATCH /api/admin/chapters/:id/premium
   * @access Admin
   * @validates Requirements 5.2
   */
  static toggleChapterPremium = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      // Verify user is admin
      if (req.user?.tipo_user !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'ADMIN_REQUIRED',
          message: 'Se requieren permisos de administrador para esta operación'
        });
      }

      const { id } = req.params;
      const { es_premium } = req.body;

      // Validate es_premium field
      if (typeof es_premium !== 'boolean') {
        return res.status(400).json({
          success: false,
          error: 'VALIDATION_ERROR',
          message: 'El campo es_premium debe ser un valor booleano'
        });
      }

      // Find chapter
      const chapter = await Capitulo.findByPk(id);
      if (!chapter) {
        return res.status(404).json({
          success: false,
          error: 'CHAPTER_NOT_FOUND',
          message: 'Capítulo no encontrado'
        });
      }

      // Update premium status
      await chapter.update({ es_premium });

      // Log admin action
      console.log(`[CapitulosController] Admin ${req.user.id} toggled chapter ${id} premium status to ${es_premium}`);

      res.json({
        success: true,
        message: `Capítulo ${es_premium ? 'marcado como premium' : 'marcado como gratuito'}`,
        data: {
          id: chapter.id,
          titulo: chapter.titulo,
          es_premium: chapter.es_premium,
          updated_by: req.user.id,
          updated_at: new Date()
        }
      });
    } catch (err) {
      console.error('[CapitulosController] toggleChapterPremium', err);
      res.status(500).json({
        success: false,
        error: 'INTERNAL_ERROR',
        message: 'Error al actualizar el estado premium del capítulo'
      });
    }
  };

  /**
   * Batch update premium status for multiple chapters (admin only)
   * 
   * @route PATCH /api/admin/chapters/batch/premium
   * @access Admin
   * @validates Requirements 5.2
   */
  static batchUpdatePremiumStatus = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      // Verify user is admin
      if (req.user?.tipo_user !== 'admin') {
        return res.status(403).json({
          success: false,
          error: 'ADMIN_REQUIRED',
          message: 'Se requieren permisos de administrador para esta operación'
        });
      }

      const { chapter_ids, es_premium } = req.body;

      // Validate chapter_ids
      if (!Array.isArray(chapter_ids) || chapter_ids.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'VALIDATION_ERROR',
          message: 'El campo chapter_ids debe ser un array no vacío de IDs'
        });
      }

      // Validate es_premium field
      if (typeof es_premium !== 'boolean') {
        return res.status(400).json({
          success: false,
          error: 'VALIDATION_ERROR',
          message: 'El campo es_premium debe ser un valor booleano'
        });
      }

      // Update multiple chapters in a transaction
      const [updatedCount] = await Capitulo.update(
        { es_premium },
        {
          where: {
            id: chapter_ids
          }
        }
      );

      // Log admin action
      console.log(`[CapitulosController] Admin ${req.user.id} batch updated ${updatedCount} chapters premium status to ${es_premium}`);

      res.json({
        success: true,
        message: `${updatedCount} capítulo(s) ${es_premium ? 'marcados como premium' : 'marcados como gratuitos'}`,
        data: {
          updated_count: updatedCount,
          chapter_ids: chapter_ids,
          es_premium: es_premium,
          updated_by: req.user.id,
          updated_at: new Date()
        }
      });
    } catch (err) {
      console.error('[CapitulosController] batchUpdatePremiumStatus', err);
      res.status(500).json({
        success: false,
        error: 'INTERNAL_ERROR',
        message: 'Error al actualizar el estado premium de los capítulos'
      });
    }
  };
}
