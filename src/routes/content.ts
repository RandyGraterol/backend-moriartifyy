import { Router, Request, Response } from 'express';
import { Pelicula, Serie, Categoria, Capitulo } from '../models/index.js';
import { requireAdmin, requireAuth } from '../middlewares/auth.js';
import { checkChapterAccess } from '../middlewares/contentAccess.middleware.js';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

// Configuración de multer para subir portadas
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../../uploads/portadas');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'portada-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage,
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Solo se permiten imágenes'));
    }
  }
});

// ============ CONTENIDO DESTACADO (PÚBLICO) ============

// Obtener contenido más reciente para el carrusel del landing page (público)
router.get('/featured', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 10;

    // Obtener películas más recientes
    const peliculas = await Pelicula.findAll({
      include: [{
        model: Categoria,
        as: 'categoriaDePelicula',
        attributes: ['id', 'nombre']
      }],
      order: [['anio', 'DESC'], ['createdAt', 'DESC']],
      limit: limit
    });

    // Obtener series más recientes
    const series = await Serie.findAll({
      include: [{
        model: Categoria,
        as: 'categoriaDeSerie',
        attributes: ['id', 'nombre']
      }],
      order: [['anio', 'DESC'], ['createdAt', 'DESC']],
      limit: limit
    });

    // Combinar y transformar
    const peliculasTransformadas = peliculas.map((p: any) => {
      const data = p.toJSON();
      return {
        id: data.id,
        title: data.titulo,
        description: data.descripcion || 'Sin descripción disponible',
        image: data.portada,
        videoUrl: data.urlVideo || null, // URL del video para preview
        genre: data.categoriaDePelicula?.nombre || 'Sin categoría',
        year: data.anio?.toString() || new Date().getFullYear().toString(),
        rating: data.puntuacion?.toFixed(1) || '0.0',
        duration: data.duracion ? `${data.duracion} min` : null,
        type: 'pelicula',
        es_premium: data.es_premium,
        createdAt: data.createdAt
      };
    });

    const seriesTransformadas = series.map((s: any) => {
      const data = s.toJSON();
      return {
        id: data.id,
        title: data.titulo,
        description: data.descripcion || 'Sin descripción disponible',
        image: data.portada,
        videoUrl: data.urlVideo || null, // URL del video para preview
        genre: data.categoriaDeSerie?.nombre || 'Sin categoría',
        year: data.anio?.toString() || new Date().getFullYear().toString(),
        rating: data.puntuacion?.toFixed(1) || '0.0',
        temporadas: data.temporadas,
        type: 'serie',
        es_premium: data.es_premium,
        createdAt: data.createdAt
      };
    });

    // Combinar y ordenar por año y fecha de creación
    const contenidoCombinado = [...peliculasTransformadas, ...seriesTransformadas]
      .sort((a, b) => {
        // Primero por año descendente
        const yearDiff = parseInt(b.year) - parseInt(a.year);
        if (yearDiff !== 0) return yearDiff;
        // Luego por fecha de creación descendente
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .slice(0, limit);

    res.json({ success: true, data: contenidoCombinado });
  } catch (error: any) {
    console.error('Error al obtener contenido destacado:', error);
    res.status(500).json({ success: false, message: 'Error al obtener contenido destacado', error: error.message });
  }
});

// ============ PELÍCULAS ============

// Obtener todas las películas (requiere autenticación)
router.get('/peliculas', requireAuth, async (req: Request, res: Response) => {
  try {
    const peliculas = await Pelicula.findAll({
      include: [{
        model: Categoria,
        as: 'categoriaDePelicula',
        attributes: ['id', 'nombre']
      }],
      order: [['createdAt', 'DESC']]
    });
    
    // Transformar los datos para que coincidan con el frontend
    const peliculasTransformadas = peliculas.map((pelicula: any) => {
      const peliculaData = pelicula.toJSON();
      return {
        ...peliculaData,
        categoria: peliculaData.categoriaDePelicula,
        tipo: 'pelicula'
      };
    });
    
    res.json(peliculasTransformadas);
  } catch (error: any) {
    console.error('Error al obtener películas:', error);
    res.status(500).json({ message: 'Error al obtener películas', error: error.message });
  }
});

// Obtener una película por ID (requiere autenticación)
router.get('/peliculas/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const pelicula = await Pelicula.findByPk(req.params.id, {
      include: [{
        model: Categoria,
        as: 'categoriaDePelicula',
        attributes: ['id', 'nombre']
      }]
    });
    
    if (!pelicula) {
      return res.status(404).json({ message: 'Película no encontrada' });
    }
    
    // Transformar los datos para que coincidan con el frontend
    const peliculaData = pelicula.toJSON() as any;
    const peliculaTransformada = {
      ...peliculaData,
      categoria: peliculaData.categoriaDePelicula,
      tipo: 'pelicula'
    };
    
    res.json(peliculaTransformada);
  } catch (error: any) {
    console.error('Error al obtener película:', error);
    res.status(500).json({ message: 'Error al obtener película', error: error.message });
  }
});

// Crear película (solo admin)
router.post('/peliculas', requireAdmin, upload.single('portada'), async (req: Request, res: Response) => {
  try {
    const { titulo, urlVideo, urlDescarga, categoria_id, descripcion, puntuacion } = req.body;
    
    if (!titulo || !urlVideo || !categoria_id) {
      return res.status(400).json({ message: 'Faltan campos requeridos' });
    }
    
    const portada = req.file ? `portadas/${req.file.filename}` : '';
    
    const pelicula = await Pelicula.create({
      titulo,
      portada,
      urlVideo,
      urlDescarga: urlDescarga || null,
      categoria_id: parseInt(categoria_id),
      descripcion,
      puntuacion: puntuacion ? parseFloat(puntuacion) : 0
    });
    
    const peliculaCompleta = await Pelicula.findByPk(pelicula.id, {
      include: [{
        model: Categoria,
        as: 'categoria',
        attributes: ['id', 'nombre']
      }]
    });
    
    res.status(201).json(peliculaCompleta);
  } catch (error: any) {
    console.error('Error al crear película:', error);
    res.status(500).json({ message: 'Error al crear película', error: error.message });
  }
});

// Actualizar película (solo admin)
router.put('/peliculas/:id', requireAdmin, upload.single('portada'), async (req: Request, res: Response) => {
  try {
    const pelicula = await Pelicula.findByPk(req.params.id);
    
    if (!pelicula) {
      return res.status(404).json({ message: 'Película no encontrada' });
    }
    
    const { titulo, urlVideo, urlDescarga, categoria_id, descripcion, puntuacion } = req.body;
    
    const updateData: any = {
      titulo: titulo || pelicula.titulo,
      urlVideo: urlVideo || pelicula.urlVideo,
      urlDescarga: urlDescarga !== undefined ? (urlDescarga || null) : pelicula.urlDescarga,
      categoria_id: categoria_id ? parseInt(categoria_id) : pelicula.categoria_id,
      descripcion: descripcion !== undefined ? descripcion : pelicula.descripcion,
      puntuacion: puntuacion !== undefined ? parseFloat(puntuacion) : pelicula.puntuacion
    };
    
    if (req.file) {
      updateData.portada = `portadas/${req.file.filename}`;
      
      // Eliminar portada anterior si existe
      if (pelicula.portada) {
        const oldPath = path.join(__dirname, '../../uploads', pelicula.portada);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
    }
    
    await pelicula.update(updateData);
    
    const peliculaActualizada = await Pelicula.findByPk(pelicula.id, {
      include: [{
        model: Categoria,
        as: 'categoria',
        attributes: ['id', 'nombre']
      }]
    });
    
    res.json(peliculaActualizada);
  } catch (error: any) {
    console.error('Error al actualizar película:', error);
    res.status(500).json({ message: 'Error al actualizar película', error: error.message });
  }
});

// Eliminar película (solo admin)
router.delete('/peliculas/:id', requireAdmin, async (req: Request, res: Response) => {
  try {
    const pelicula = await Pelicula.findByPk(req.params.id);
    
    if (!pelicula) {
      return res.status(404).json({ message: 'Película no encontrada' });
    }
    
    // Eliminar portada si existe
    if (pelicula.portada) {
      const portadaPath = path.join(__dirname, '../../uploads', pelicula.portada);
      if (fs.existsSync(portadaPath)) {
        fs.unlinkSync(portadaPath);
      }
    }
    
    await pelicula.destroy();
    res.json({ message: 'Película eliminada correctamente' });
  } catch (error: any) {
    console.error('Error al eliminar película:', error);
    res.status(500).json({ message: 'Error al eliminar película', error: error.message });
  }
});

// ============ SERIES ============

// Obtener todas las series (requiere autenticación)
router.get('/series', requireAuth, async (req: Request, res: Response) => {
  try {
    const series = await Serie.findAll({
      include: [
        {
          model: Categoria,
          as: 'categoriaDeSerie',
          attributes: ['id', 'nombre']
        },
        {
          model: Capitulo,
          as: 'capitulosDeSerie',
          attributes: ['id', 'titulo', 'urlVideo', 'numero', 'temporada', 'descripcion', 'portada'],
          required: false
        }
      ],
      order: [['createdAt', 'DESC'], [{ model: Capitulo, as: 'capitulosDeSerie' }, 'temporada', 'ASC'], [{ model: Capitulo, as: 'capitulosDeSerie' }, 'numero', 'ASC']]
    });
    
    // Transformar los datos para que coincidan con el frontend
    const seriesTransformadas = series.map((serie: any) => {
      const serieData = serie.toJSON();
      return {
        ...serieData,
        categoria: serieData.categoriaDeSerie,
        episodios: serieData.capitulosDeSerie,
        tipo: 'serie'
      };
    });
    
    res.json(seriesTransformadas);
  } catch (error: any) {
    console.error('Error al obtener series:', error);
    res.status(500).json({ message: 'Error al obtener series', error: error.message });
  }
});

// Obtener una serie por ID (requiere autenticación)
router.get('/series/:id', requireAuth, async (req: Request, res: Response) => {
  try {
    const serie = await Serie.findByPk(req.params.id, {
      include: [
        {
          model: Categoria,
          as: 'categoriaDeSerie',
          attributes: ['id', 'nombre']
        },
        {
          model: Capitulo,
          as: 'capitulosDeSerie',
          attributes: ['id', 'titulo', 'urlVideo', 'numero', 'temporada', 'descripcion', 'portada'],
          required: false
        }
      ],
      order: [[{ model: Capitulo, as: 'capitulosDeSerie' }, 'temporada', 'ASC'], [{ model: Capitulo, as: 'capitulosDeSerie' }, 'numero', 'ASC']]
    });
    
    if (!serie) {
      return res.status(404).json({ message: 'Serie no encontrada' });
    }
    
    // Transformar los datos para que coincidan con el frontend
    const serieData = serie.toJSON() as any;
    const serieTransformada = {
      ...serieData,
      categoria: serieData.categoriaDeSerie,
      episodios: serieData.capitulosDeSerie,
      tipo: 'serie'
    };
    
    res.json(serieTransformada);
  } catch (error: any) {
    console.error('Error al obtener serie:', error);
    res.status(500).json({ message: 'Error al obtener serie', error: error.message });
  }
});

// Crear serie (solo admin)
router.post('/series', requireAdmin, upload.single('portada'), async (req: Request, res: Response) => {
  try {
    const { titulo, urlVideo, categoria_id, descripcion, puntuacion } = req.body;
    
    if (!titulo || !categoria_id) {
      return res.status(400).json({ message: 'Faltan campos requeridos' });
    }
    
    const portada = req.file ? `portadas/${req.file.filename}` : '';
    
    const serie = await Serie.create({
      titulo,
      portada,
      urlVideo: urlVideo || '',
      categoria_id: parseInt(categoria_id),
      descripcion,
      puntuacion: puntuacion ? parseFloat(puntuacion) : 0
    });
    
    const serieCompleta = await Serie.findByPk(serie.id, {
      include: [{
        model: Categoria,
        as: 'categoria',
        attributes: ['id', 'nombre']
      }]
    });
    
    res.status(201).json(serieCompleta);
  } catch (error: any) {
    console.error('Error al crear serie:', error);
    res.status(500).json({ message: 'Error al crear serie', error: error.message });
  }
});

// Actualizar serie (solo admin)
router.put('/series/:id', requireAdmin, upload.single('portada'), async (req: Request, res: Response) => {
  try {
    const serie = await Serie.findByPk(req.params.id);
    
    if (!serie) {
      return res.status(404).json({ message: 'Serie no encontrada' });
    }
    
    const { titulo, urlVideo, categoria_id, descripcion, puntuacion } = req.body;
    
    const updateData: any = {
      titulo: titulo || serie.titulo,
      urlVideo: urlVideo !== undefined ? urlVideo : serie.urlVideo,
      categoria_id: categoria_id ? parseInt(categoria_id) : serie.categoria_id,
      descripcion: descripcion !== undefined ? descripcion : serie.descripcion,
      puntuacion: puntuacion !== undefined ? parseFloat(puntuacion) : serie.puntuacion
    };
    
    if (req.file) {
      updateData.portada = `portadas/${req.file.filename}`;
      
      // Eliminar portada anterior si existe
      if (serie.portada) {
        const oldPath = path.join(__dirname, '../../uploads', serie.portada);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
    }
    
    await serie.update(updateData);
    
    const serieActualizada = await Serie.findByPk(serie.id, {
      include: [{
        model: Categoria,
        as: 'categoria',
        attributes: ['id', 'nombre']
      }]
    });
    
    res.json(serieActualizada);
  } catch (error: any) {
    console.error('Error al actualizar serie:', error);
    res.status(500).json({ message: 'Error al actualizar serie', error: error.message });
  }
});

// Eliminar serie (solo admin)
router.delete('/series/:id', requireAdmin, async (req: Request, res: Response) => {
  try {
    const serie = await Serie.findByPk(req.params.id);
    
    if (!serie) {
      return res.status(404).json({ message: 'Serie no encontrada' });
    }
    
    // Eliminar portada si existe
    if (serie.portada) {
      const portadaPath = path.join(__dirname, '../../uploads', serie.portada);
      if (fs.existsSync(portadaPath)) {
        fs.unlinkSync(portadaPath);
      }
    }
    
    await serie.destroy();
    res.json({ message: 'Serie eliminada correctamente' });
  } catch (error: any) {
    console.error('Error al eliminar serie:', error);
    res.status(500).json({ message: 'Error al eliminar serie', error: error.message });
  }
});

// ============ CATEGORÍAS ============

// Obtener todas las categorías (requiere autenticación)
router.get('/categorias', requireAuth, async (req: Request, res: Response) => {
  try {
    const categorias = await Categoria.findAll({
      where: { status: true },
      order: [['nombre', 'ASC']]
    });
    res.json(categorias);
  } catch (error: any) {
    console.error('Error al obtener categorías:', error);
    res.status(500).json({ message: 'Error al obtener categorías', error: error.message });
  }
});

// ============ CAPÍTULOS ============

// Obtener capítulos de una serie (requiere autenticación)
router.get('/series/:serieId/capitulos', requireAuth, async (req: Request, res: Response) => {
  try {
    const capitulos = await Capitulo.findAll({
      where: { serie_id: req.params.serieId },
      order: [['temporada', 'ASC'], ['numero', 'ASC']]
    });
    res.json(capitulos);
  } catch (error: any) {
    console.error('Error al obtener capítulos:', error);
    res.status(500).json({ message: 'Error al obtener capítulos', error: error.message });
  }
});

// Obtener un capítulo específico (requiere autenticación y verificación de acceso premium)
// Este endpoint se usa cuando el usuario intenta acceder al video del capítulo
router.get('/capitulos/:id', requireAuth, checkChapterAccess, async (req: Request, res: Response) => {
  try {
    const capitulo = await Capitulo.findByPk(req.params.id, {
      include: [
        { model: Serie, as: 'serieDeCapitulo', attributes: ['id', 'titulo', 'portada'] },
        { model: Categoria, as: 'categoriaDeCapitulo', attributes: ['id', 'nombre'] }
      ]
    });
    
    if (!capitulo) {
      return res.status(404).json({ message: 'Capítulo no encontrado' });
    }
    
    res.json(capitulo);
  } catch (error: any) {
    console.error('Error al obtener capítulo:', error);
    res.status(500).json({ message: 'Error al obtener capítulo', error: error.message });
  }
});

// Crear capítulo (solo admin)
router.post('/series/:serieId/capitulos', requireAdmin, upload.single('portada'), async (req: Request, res: Response) => {
  try {
    const { titulo, urlVideo, urlDescarga, descripcion, numero, temporada } = req.body;
    const serieId = parseInt(req.params.serieId);
    
    if (!titulo || !urlVideo || !numero) {
      return res.status(400).json({ message: 'Faltan campos requeridos' });
    }
    
    // Verificar que la serie existe
    const serie = await Serie.findByPk(serieId);
    if (!serie) {
      return res.status(404).json({ message: 'Serie no encontrada' });
    }
    
    const portada = req.file ? `portadas/${req.file.filename}` : serie.portada;
    
    const capitulo = await Capitulo.create({
      titulo,
      portada,
      urlVideo,
      urlDescarga: urlDescarga || null,
      categoria_id: serie.categoria_id,
      descripcion,
      serie_id: serieId,
      numero: parseInt(numero),
      temporada: temporada ? parseInt(temporada) : 1
    });
    
    res.status(201).json(capitulo);
  } catch (error: any) {
    console.error('Error al crear capítulo:', error);
    res.status(500).json({ message: 'Error al crear capítulo', error: error.message });
  }
});

// Actualizar capítulo (solo admin)
router.put('/capitulos/:id', requireAdmin, upload.single('portada'), async (req: Request, res: Response) => {
  try {
    const capitulo = await Capitulo.findByPk(req.params.id);
    
    if (!capitulo) {
      return res.status(404).json({ message: 'Capítulo no encontrado' });
    }
    
    const { titulo, urlVideo, urlDescarga, descripcion, numero, temporada } = req.body;
    
    const updateData: any = {
      titulo: titulo || capitulo.titulo,
      urlVideo: urlVideo || capitulo.urlVideo,
      urlDescarga: urlDescarga !== undefined ? (urlDescarga || null) : capitulo.urlDescarga,
      descripcion: descripcion !== undefined ? descripcion : capitulo.descripcion,
      numero: numero ? parseInt(numero) : capitulo.numero,
      temporada: temporada ? parseInt(temporada) : capitulo.temporada
    };
    
    if (req.file) {
      updateData.portada = `portadas/${req.file.filename}`;
      
      // Eliminar portada anterior si existe
      if (capitulo.portada) {
        const oldPath = path.join(__dirname, '../../uploads', capitulo.portada);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
    }
    
    await capitulo.update(updateData);
    res.json(capitulo);
  } catch (error: any) {
    console.error('Error al actualizar capítulo:', error);
    res.status(500).json({ message: 'Error al actualizar capítulo', error: error.message });
  }
});

// Eliminar capítulo (solo admin)
router.delete('/capitulos/:id', requireAdmin, async (req: Request, res: Response) => {
  try {
    const capitulo = await Capitulo.findByPk(req.params.id);
    
    if (!capitulo) {
      return res.status(404).json({ message: 'Capítulo no encontrado' });
    }
    
    // Eliminar portada si existe
    if (capitulo.portada) {
      const portadaPath = path.join(__dirname, '../../uploads', capitulo.portada);
      if (fs.existsSync(portadaPath)) {
        fs.unlinkSync(portadaPath);
      }
    }
    
    await capitulo.destroy();
    res.json({ message: 'Capítulo eliminado correctamente' });
  } catch (error: any) {
    console.error('Error al eliminar capítulo:', error);
    res.status(500).json({ message: 'Error al eliminar capítulo', error: error.message });
  }
});

export default router;
