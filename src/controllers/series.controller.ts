import { Request, Response } from 'express';
import { Serie, Categoria, Capitulo } from '@models/index.js';
import { PlanAuthRequest, addAccessInfoToContent } from '@middlewares/planAccess.middleware.js';
import { crearNotificacionNuevoContenido } from './notificaciones.controller.js';

export class SeriesController {
  /**
   * GET /series – Obtener todas las series con información de acceso
   */
  static getSeries = async (req: PlanAuthRequest, res: Response): Promise<any> => {
    try {
      const { categoria_id, es_premium, search } = req.query;
      
      const whereClause: any = {};
      if (categoria_id) whereClause.categoria_id = categoria_id;
      if (es_premium !== undefined) whereClause.es_premium = es_premium === 'true';

      let series = await Serie.findAll({
        where: whereClause,
        include: [
          { model: Categoria, as: 'categoriaDeSerie', attributes: ['id', 'nombre'] },
          { model: Capitulo, as: 'capitulosDeSerie', order: [['numero', 'ASC']] }
        ],
        order: [['createdAt', 'DESC']]
      });

      if (search) {
        const searchLower = (search as string).toLowerCase();
        series = series.filter(s => 
          s.titulo.toLowerCase().includes(searchLower) ||
          (s.descripcion && s.descripcion.toLowerCase().includes(searchLower))
        );
      }

      // Añadir información de acceso a cada serie
      const seriesWithAccess = series.map(s => {
        const serieData = s.toJSON() as any;
        return addAccessInfoToContent(serieData, req.planAccess);
      });

      res.json({ success: true, data: seriesWithAccess });
    } catch (err) {
      console.error('[SeriesController] getSeries', err);
      res.status(500).json({ success: false, error: 'Error al obtener series' });
    }
  };

  /**
   * GET /series/:id – Obtener una serie por ID con verificación de acceso
   */
  static getSerieById = async (req: PlanAuthRequest, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const serie = await Serie.findByPk(id, {
        include: [
          { model: Categoria, as: 'categoriaDeSerie', attributes: ['id', 'nombre'] },
          { model: Capitulo, as: 'capitulosDeSerie', order: [['numero', 'ASC']] }
        ],
      });

      if (!serie) {
        return res.status(404).json({ success: false, error: 'Serie no encontrada' });
      }

      const serieData = serie.toJSON() as any;
      const serieWithAccess = addAccessInfoToContent(serieData, req.planAccess);

      // Si es contenido premium y el usuario no tiene acceso, ocultar URLs de video
      if (serieWithAccess.acceso.bloqueado) {
        // Ocultar URLs de video de los capítulos
        if (serieWithAccess.capitulosDeSerie) {
          serieWithAccess.capitulosDeSerie = serieWithAccess.capitulosDeSerie.map((cap: any) => ({
            ...cap,
            urlVideo: null
          }));
        }
        return res.status(403).json({ 
          success: false, 
          error: 'Se requiere una suscripción de pago para acceder a este contenido',
          code: 'PREMIUM_REQUIRED',
          data: serieWithAccess
        });
      }

      res.json({ success: true, data: serieWithAccess });
    } catch (err) {
      console.error('[SeriesController] getSerieById', err);
      res.status(500).json({ success: false, error: 'Error al obtener serie' });
    }
  };


  /**
   * POST /series – Crear nueva serie
   */
  static createSerie = async (req: Request, res: Response): Promise<any> => {
    try {
      const { 
        titulo, 
        categoria_id, 
        descripcion = '', 
        puntuacion = 0,
        es_premium = false,
        anio,
        temporadas = 1
      } = req.body;

      if (!titulo || !categoria_id) {
        return res.status(400).json({ 
          success: false, 
          error: 'Campos requeridos: titulo, categoria_id' 
        });
      }

      const categoria = await Categoria.findByPk(categoria_id);
      if (!categoria) {
        return res.status(400).json({ success: false, error: 'La categoría no existe' });
      }

      const portada = req.file ? req.file.filename : 'placeholder.svg';

      const serie = await Serie.create({
        titulo,
        portada,
        categoria_id: parseInt(categoria_id, 10),
        descripcion,
        puntuacion: parseFloat(puntuacion) || 0,
        es_premium: es_premium === 'true' || es_premium === true,
        anio: anio ? parseInt(anio, 10) : undefined,
        temporadas: temporadas ? parseInt(temporadas, 10) : 1
      });

      // Crear notificación automática para todos los usuarios
      await crearNotificacionNuevoContenido(serie.id, 'serie', titulo, portada);

      res.status(201).json({ 
        success: true, 
        message: 'Serie registrada exitosamente', 
        data: serie 
      });
    } catch (err) {
      console.error('[SeriesController] createSerie', err);
      res.status(500).json({ success: false, error: 'Error al registrar serie' });
    }
  };

  /**
   * PUT /series/:id – Actualizar serie
   */
  static updateSerie = async (req: Request, res: Response): Promise<any> => {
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
        temporadas
      } = req.body;

      const serie = await Serie.findByPk(id);
      if (!serie) {
        return res.status(404).json({ success: false, error: 'Serie no encontrada' });
      }

      if (categoria_id && categoria_id !== serie.categoria_id) {
        const categoria = await Categoria.findByPk(categoria_id);
        if (!categoria) {
          return res.status(400).json({ success: false, error: 'La categoría no existe' });
        }
      }

      const updateData: any = {};
      if (titulo !== undefined) updateData.titulo = titulo;
      if (urlVideo !== undefined) updateData.urlVideo = urlVideo;
      if (categoria_id !== undefined) updateData.categoria_id = parseInt(categoria_id, 10);
      if (descripcion !== undefined) updateData.descripcion = descripcion;
      if (puntuacion !== undefined) updateData.puntuacion = parseFloat(puntuacion);
      if (es_premium !== undefined) updateData.es_premium = es_premium === 'true' || es_premium === true;
      if (anio !== undefined) updateData.anio = anio ? parseInt(anio, 10) : null;
      if (temporadas !== undefined) updateData.temporadas = parseInt(temporadas, 10);
      
      if (req.file) {
        updateData.portada = req.file.filename;
      }

      await serie.update(updateData);

      await serie.reload({
        include: [
          { model: Categoria, as: 'categoriaDeSerie', attributes: ['id', 'nombre'] },
          { model: Capitulo, as: 'capitulosDeSerie' }
        ],
      });

      res.json({ 
        success: true, 
        message: 'Serie actualizada exitosamente', 
        data: serie 
      });
    } catch (err) {
      console.error('[SeriesController] updateSerie', err);
      res.status(500).json({ success: false, error: 'Error al actualizar serie' });
    }
  };

  /**
   * DELETE /series/:id – Eliminar serie
   */
  static deleteSerie = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const serie = await Serie.findByPk(id);
      
      if (!serie) {
        return res.status(404).json({ success: false, error: 'Serie no encontrada' });
      }

      await serie.destroy();
      res.json({ success: true, message: 'Serie eliminada', deletedId: id });
    } catch (err) {
      console.error('[SeriesController] deleteSerie', err);
      res.status(500).json({ success: false, error: 'Error al eliminar serie' });
    }
  };


  // ==================== CAPÍTULOS ====================

  /**
   * GET /series/:id/capitulos – Obtener capítulos de una serie con verificación de acceso
   * Ahora verifica es_premium tanto a nivel de serie como de capítulo individual
   */
  static getCapitulos = async (req: PlanAuthRequest, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      
      const serie = await Serie.findByPk(id);
      if (!serie) {
        return res.status(404).json({ success: false, error: 'Serie no encontrada' });
      }

      // Verificar si el usuario tiene plan de pago
      const hasPaidSubscription = req.planAccess?.hasActiveSubscription === true && 
                                   (req.planAccess?.plan?.es_plan_pago ?? false);

      const capitulos = await Capitulo.findAll({
        where: { serie_id: id },
        order: [['temporada', 'ASC'], ['numero', 'ASC']]
      });

      // Procesar cada capítulo según su estado premium individual
      const capitulosConAcceso = capitulos.map(cap => {
        const capData = cap.toJSON() as any;
        // Un capítulo está bloqueado si:
        // 1. La serie es premium Y el usuario no tiene plan de pago, O
        // 2. El capítulo individual es premium Y el usuario no tiene plan de pago
        const capituloEsPremium = serie.es_premium || capData.es_premium;
        const bloqueado = capituloEsPremium && !hasPaidSubscription;
        
        return {
          ...capData,
          urlVideo: bloqueado ? null : capData.urlVideo,
          acceso: {
            permitido: !bloqueado,
            bloqueado,
            razon: bloqueado ? 'PREMIUM_REQUIRED' : undefined
          }
        };
      });

      res.json({ 
        success: true, 
        data: capitulosConAcceso,
        serie_es_premium: serie.es_premium,
        usuario_tiene_acceso: hasPaidSubscription
      });
    } catch (err) {
      console.error('[SeriesController] getCapitulos', err);
      res.status(500).json({ success: false, error: 'Error al obtener capítulos' });
    }
  };

  /**
   * POST /series/:id/capitulos – Crear capítulo
   */
  static createCapitulo = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const { numero, titulo, urlVideo, urlDescarga, duracion, temporada = 1, es_premium = false } = req.body;

      const serie = await Serie.findByPk(id);
      if (!serie) {
        return res.status(404).json({ success: false, error: 'Serie no encontrada' });
      }

      if (!numero || !titulo || !urlVideo) {
        return res.status(400).json({ 
          success: false, 
          error: 'Campos requeridos: numero, titulo, urlVideo' 
        });
      }

      // Verificar que no exista un capítulo con el mismo número en la misma temporada
      const existingCap = await Capitulo.findOne({
        where: { serie_id: id, numero: parseInt(numero, 10), temporada: parseInt(temporada, 10) }
      });

      if (existingCap) {
        return res.status(409).json({ 
          success: false, 
          error: `Ya existe el capítulo ${numero} en la temporada ${temporada}` 
        });
      }

      const capitulo = await Capitulo.create({
        serie_id: parseInt(id, 10),
        categoria_id: serie.categoria_id,
        numero: parseInt(numero, 10),
        titulo,
        urlVideo,
        urlDescarga: urlDescarga || null,
        duracion: duracion ? parseInt(duracion, 10) : undefined,
        temporada: parseInt(temporada, 10),
        es_premium: es_premium === 'true' || es_premium === true
      });

      res.status(201).json({ 
        success: true, 
        message: 'Capítulo creado exitosamente', 
        data: capitulo 
      });
    } catch (err) {
      console.error('[SeriesController] createCapitulo', err);
      res.status(500).json({ success: false, error: 'Error al crear capítulo' });
    }
  };

  /**
   * PUT /series/:serieId/capitulos/:capituloId – Actualizar capítulo
   */
  static updateCapitulo = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id, capituloId } = req.params;
      const { numero, titulo, urlVideo, urlDescarga, duracion, temporada, es_premium } = req.body;

      const capitulo = await Capitulo.findOne({
        where: { id: capituloId, serie_id: id }
      });

      if (!capitulo) {
        return res.status(404).json({ success: false, error: 'Capítulo no encontrado' });
      }

      const updateData: any = {};
      if (numero !== undefined) updateData.numero = parseInt(numero, 10);
      if (titulo !== undefined) updateData.titulo = titulo;
      if (urlVideo !== undefined) updateData.urlVideo = urlVideo;
      if (urlDescarga !== undefined) updateData.urlDescarga = urlDescarga || null;
      if (duracion !== undefined) updateData.duracion = duracion ? parseInt(duracion, 10) : null;
      if (temporada !== undefined) updateData.temporada = parseInt(temporada, 10);
      if (es_premium !== undefined) updateData.es_premium = es_premium === 'true' || es_premium === true;

      await capitulo.update(updateData);

      res.json({ 
        success: true, 
        message: 'Capítulo actualizado exitosamente', 
        data: capitulo 
      });
    } catch (err) {
      console.error('[SeriesController] updateCapitulo', err);
      res.status(500).json({ success: false, error: 'Error al actualizar capítulo' });
    }
  };

  /**
   * DELETE /series/:serieId/capitulos/:capituloId – Eliminar capítulo
   */
  static deleteCapitulo = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id, capituloId } = req.params;

      const capitulo = await Capitulo.findOne({
        where: { id: capituloId, serie_id: id }
      });

      if (!capitulo) {
        return res.status(404).json({ success: false, error: 'Capítulo no encontrado' });
      }

      await capitulo.destroy();
      res.json({ success: true, message: 'Capítulo eliminado', deletedId: capituloId });
    } catch (err) {
      console.error('[SeriesController] deleteCapitulo', err);
      res.status(500).json({ success: false, error: 'Error al eliminar capítulo' });
    }
  };
}
