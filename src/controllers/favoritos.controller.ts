import { Request, Response } from 'express';
import { Favorito, Pelicula, Serie } from '../models/index.js';
import { AuthRequest } from '../middlewares/auth.js';

export class FavoritosController {
  /**
   * Obtener todos los favoritos del usuario autenticado
   */
  static async getMisFavoritos(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ success: false, message: 'No autenticado' });
      }

      const favoritos = await Favorito.findAll({
        where: { usuario_id: userId },
        order: [['createdAt', 'DESC']]
      });

      // Enriquecer con información del contenido
      const favoritosConContenido = await Promise.all(
        favoritos.map(async (fav) => {
          let contenido = null;
          
          if (fav.tipo_contenido === 'pelicula') {
            contenido = await Pelicula.findByPk(fav.contenido_id, {
              attributes: ['id', 'titulo', 'portada', 'puntuacion', 'anio', 'duracion', 'descripcion', 'urlVideo', 'categoria_id', 'es_premium']
            });
          } else if (fav.tipo_contenido === 'serie') {
            contenido = await Serie.findByPk(fav.contenido_id, {
              attributes: ['id', 'titulo', 'portada', 'puntuacion', 'anio', 'temporadas', 'descripcion', 'urlVideo', 'categoria_id', 'es_premium']
            });
          }

          return {
            id: fav.id,
            usuario_id: fav.usuario_id,
            contenido_id: fav.contenido_id,
            tipo_contenido: fav.tipo_contenido,
            contenido: contenido ? contenido.toJSON() : null,
            createdAt: fav.createdAt
          };
        })
      );

      // Filtrar favoritos cuyo contenido ya no existe
      const favoritosValidos = favoritosConContenido.filter(f => f.contenido !== null);

      return res.json({ success: true, data: favoritosValidos });
    } catch (error) {
      console.error('Error getting favorites:', error);
      return res.status(500).json({ success: false, message: 'Error al obtener favoritos' });
    }
  }

  /**
   * Agregar contenido a favoritos
   */
  static async addFavorito(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ success: false, message: 'No autenticado' });
      }

      const { contenido_id, tipo_contenido } = req.body;

      if (!contenido_id || !tipo_contenido) {
        return res.status(400).json({ 
          success: false, 
          message: 'contenido_id y tipo_contenido son requeridos' 
        });
      }

      if (!['pelicula', 'serie'].includes(tipo_contenido)) {
        return res.status(400).json({ 
          success: false, 
          message: 'tipo_contenido debe ser "pelicula" o "serie"' 
        });
      }

      // Verificar que el contenido existe
      let contenidoExiste = false;
      if (tipo_contenido === 'pelicula') {
        contenidoExiste = !!(await Pelicula.findByPk(contenido_id));
      } else {
        contenidoExiste = !!(await Serie.findByPk(contenido_id));
      }

      if (!contenidoExiste) {
        return res.status(404).json({ success: false, message: 'Contenido no encontrado' });
      }

      // Verificar si ya existe
      const existente = await Favorito.findOne({
        where: { usuario_id: userId, contenido_id, tipo_contenido }
      });

      if (existente) {
        return res.status(409).json({ 
          success: false, 
          message: 'Este contenido ya está en tus favoritos',
          data: existente
        });
      }

      const favorito = await Favorito.create({
        usuario_id: userId,
        contenido_id,
        tipo_contenido
      });

      return res.status(201).json({ success: true, data: favorito });
    } catch (error) {
      console.error('Error adding favorite:', error);
      return res.status(500).json({ success: false, message: 'Error al agregar favorito' });
    }
  }

  /**
   * Eliminar favorito por ID
   */
  static async removeFavorito(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ success: false, message: 'No autenticado' });
      }

      const { id } = req.params;

      const favorito = await Favorito.findOne({
        where: { id, usuario_id: userId }
      });

      if (!favorito) {
        return res.status(404).json({ success: false, message: 'Favorito no encontrado' });
      }

      await favorito.destroy();

      return res.json({ success: true, message: 'Favorito eliminado' });
    } catch (error) {
      console.error('Error removing favorite:', error);
      return res.status(500).json({ success: false, message: 'Error al eliminar favorito' });
    }
  }

  /**
   * Verificar si un contenido está en favoritos
   */
  static async checkFavorito(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ success: false, message: 'No autenticado' });
      }

      const { tipo, contenidoId } = req.params;

      if (!['pelicula', 'serie'].includes(tipo)) {
        return res.status(400).json({ 
          success: false, 
          message: 'tipo debe ser "pelicula" o "serie"' 
        });
      }

      const favorito = await Favorito.findOne({
        where: { 
          usuario_id: userId, 
          contenido_id: parseInt(contenidoId), 
          tipo_contenido: tipo 
        }
      });

      return res.json({ 
        success: true, 
        data: { 
          isFavorito: !!favorito,
          favoritoId: favorito?.id || null
        } 
      });
    } catch (error) {
      console.error('Error checking favorite:', error);
      return res.status(500).json({ success: false, message: 'Error al verificar favorito' });
    }
  }

  /**
   * Toggle favorito (agregar si no existe, eliminar si existe)
   */
  static async toggleFavorito(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ success: false, message: 'No autenticado' });
      }

      const { contenido_id, tipo_contenido } = req.body;

      if (!contenido_id || !tipo_contenido) {
        return res.status(400).json({ 
          success: false, 
          message: 'contenido_id y tipo_contenido son requeridos' 
        });
      }

      const existente = await Favorito.findOne({
        where: { usuario_id: userId, contenido_id, tipo_contenido }
      });

      if (existente) {
        await existente.destroy();
        return res.json({ 
          success: true, 
          data: { action: 'removed', isFavorito: false } 
        });
      } else {
        const favorito = await Favorito.create({
          usuario_id: userId,
          contenido_id,
          tipo_contenido
        });
        return res.status(201).json({ 
          success: true, 
          data: { action: 'added', isFavorito: true, favorito } 
        });
      }
    } catch (error) {
      console.error('Error toggling favorite:', error);
      return res.status(500).json({ success: false, message: 'Error al cambiar favorito' });
    }
  }
}
