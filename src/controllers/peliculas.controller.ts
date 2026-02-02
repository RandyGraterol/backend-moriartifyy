import { Request, Response } from 'express';
import { Pelicula, Categoria } from '@models/index.js';
import { PlanAuthRequest, addAccessInfoToContent } from '@middlewares/planAccess.middleware.js';
import { crearNotificacionNuevoContenido } from './notificaciones.controller.js';

export class PeliculasController {
  /**
   * GET /peliculas – Obtener todas las películas con información de acceso
   */
  static getPeliculas = async (req: PlanAuthRequest, res: Response): Promise<any> => {
    try {
      const { categoria_id, es_premium, search } = req.query;
      
      const whereClause: any = {};
      if (categoria_id) whereClause.categoria_id = categoria_id;
      if (es_premium !== undefined) whereClause.es_premium = es_premium === 'true';

      let pelis = await Pelicula.findAll({
        where: whereClause,
        include: [{ model: Categoria, as: 'categoriaDePelicula', attributes: ['id', 'nombre'] }],
        order: [['createdAt', 'DESC']]
      });

      // Filtrar por búsqueda si se proporciona
      if (search) {
        const searchLower = (search as string).toLowerCase();
        pelis = pelis.filter(p => 
          p.titulo.toLowerCase().includes(searchLower) ||
          (p.descripcion && p.descripcion.toLowerCase().includes(searchLower))
        );
      }

      // Añadir información de acceso a cada película
      const pelisWithAccess = pelis.map(p => {
        const peliculaData = p.toJSON() as any;
        return addAccessInfoToContent(peliculaData, req.planAccess);
      });

      res.json({ success: true, data: pelisWithAccess });
    } catch (err) {
      console.error('[PeliculasController] getPeliculas', err);
      res.status(500).json({ success: false, error: 'Error al obtener películas' });
    }
  };

  /**
   * GET /peliculas/:id – Obtener una película por ID con verificación de acceso
   */
  static getPeliculaById = async (req: PlanAuthRequest, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      
      // DEBUG: Log de información de acceso
      console.log('[PeliculasController] getPeliculaById - ID:', id);
      console.log('[PeliculasController] Usuario:', req.user?.id, req.user?.correo);
      console.log('[PeliculasController] Plan Access:', JSON.stringify(req.planAccess, null, 2));
      
      const peli = await Pelicula.findByPk(id, {
        include: [{ model: Categoria, as: 'categoriaDePelicula', attributes: ['id', 'nombre'] }],
      });

      if (!peli) {
        return res.status(404).json({ success: false, error: 'Película no encontrada' });
      }

      const peliculaData = peli.toJSON() as any;
      console.log('[PeliculasController] Película es_premium:', peliculaData.es_premium);
      
      const peliculaWithAccess = addAccessInfoToContent(peliculaData, req.planAccess);
      console.log('[PeliculasController] Acceso calculado:', JSON.stringify(peliculaWithAccess.acceso, null, 2));

      // Si es contenido premium y el usuario no tiene acceso, no incluir URL del video
      if (peliculaWithAccess.acceso.bloqueado) {
        peliculaWithAccess.urlVideo = null;
        console.log('[PeliculasController] ACCESO BLOQUEADO - Retornando 403');
        return res.status(403).json({ 
          success: false, 
          error: 'Se requiere una suscripción de pago para acceder a este contenido',
          code: 'PREMIUM_REQUIRED',
          data: peliculaWithAccess
        });
      }

      console.log('[PeliculasController] ACCESO PERMITIDO - Retornando película');
      res.json({ success: true, data: peliculaWithAccess });
    } catch (err) {
      console.error('[PeliculasController] getPeliculaById', err);
      res.status(500).json({ success: false, error: 'Error al obtener película' });
    }
  };


  /**
   * POST /peliculas – Registrar nueva película
   * Espera multipart/form-data con campo "portada" (archivo) y resto de datos en body.
   */
  static createPelicula = async (req: Request, res: Response): Promise<any> => {
    try {
      const {
        titulo,
        urlVideo,
        categoria_id,
        descripcion = '',
        puntuacion = 0,
        es_premium = false,
        anio,
        duracion
      } = req.body;

      if (!titulo || !urlVideo || !categoria_id) {
        return res.status(400).json({ 
          success: false, 
          error: 'Campos requeridos: titulo, urlVideo, categoria_id' 
        });
      }

      // Verificar que la categoría existe
      const categoria = await Categoria.findByPk(categoria_id);
      if (!categoria) {
        return res.status(400).json({ success: false, error: 'La categoría no existe' });
      }

      const portada = req.file ? req.file.filename : 'placeholder.svg';

      const peli = await Pelicula.create({
        titulo,
        portada,
        urlVideo,
        categoria_id: parseInt(categoria_id, 10),
        descripcion,
        puntuacion: parseFloat(puntuacion) || 0,
        es_premium: es_premium === 'true' || es_premium === true,
        anio: anio ? parseInt(anio, 10) : undefined,
        duracion: duracion ? parseInt(duracion, 10) : undefined
      });

      // Crear notificación automática para todos los usuarios
      await crearNotificacionNuevoContenido(peli.id, 'pelicula', titulo, portada);

      res.status(201).json({ 
        success: true, 
        message: 'Película registrada exitosamente', 
        data: peli 
      });
    } catch (err) {
      console.error('[PeliculasController] createPelicula', err);
      res.status(500).json({ success: false, error: 'Error al registrar película' });
    }
  };

  /**
   * PUT /peliculas/:id – Actualizar película
   */
  static updatePelicula = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const {
        titulo,
        urlVideo,
        categoria_id,
        descripcion,
        puntuacion,
        es_premium,
        anio,
        duracion
      } = req.body;

      const peli = await Pelicula.findByPk(id);
      if (!peli) {
        return res.status(404).json({ success: false, error: 'Película no encontrada' });
      }

      // Verificar categoría si se está cambiando
      if (categoria_id && categoria_id !== peli.categoria_id) {
        const categoria = await Categoria.findByPk(categoria_id);
        if (!categoria) {
          return res.status(400).json({ success: false, error: 'La categoría no existe' });
        }
      }

      // Construir objeto de actualización solo con campos proporcionados
      const updateData: any = {};
      if (titulo !== undefined) updateData.titulo = titulo;
      if (urlVideo !== undefined) updateData.urlVideo = urlVideo;
      if (categoria_id !== undefined) updateData.categoria_id = parseInt(categoria_id, 10);
      if (descripcion !== undefined) updateData.descripcion = descripcion;
      if (puntuacion !== undefined) updateData.puntuacion = parseFloat(puntuacion);
      if (es_premium !== undefined) updateData.es_premium = es_premium === 'true' || es_premium === true;
      if (anio !== undefined) updateData.anio = anio ? parseInt(anio, 10) : null;
      if (duracion !== undefined) updateData.duracion = duracion ? parseInt(duracion, 10) : null;
      
      // Actualizar portada si se subió nueva imagen
      if (req.file) {
        updateData.portada = req.file.filename;
      }

      await peli.update(updateData);

      // Recargar con relaciones
      await peli.reload({
        include: [{ model: Categoria, as: 'categoriaDePelicula', attributes: ['id', 'nombre'] }],
      });

      res.json({ 
        success: true, 
        message: 'Película actualizada exitosamente', 
        data: peli 
      });
    } catch (err) {
      console.error('[PeliculasController] updatePelicula', err);
      res.status(500).json({ success: false, error: 'Error al actualizar película' });
    }
  };

  /**
   * DELETE /peliculas/:id – Eliminar película
   */
  static deletePelicula = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const peli = await Pelicula.findByPk(id);
      
      if (!peli) {
        return res.status(404).json({ success: false, error: 'Película no encontrada' });
      }

      await peli.destroy();
      res.json({ success: true, message: 'Película eliminada', deletedId: id });
    } catch (err) {
      console.error('[PeliculasController] deletePelicula', err);
      res.status(500).json({ success: false, error: 'Error al eliminar película' });
    }
  };
}
