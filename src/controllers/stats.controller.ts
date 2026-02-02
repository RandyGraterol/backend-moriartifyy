/**
 * Stats Controller
 * Provides statistics for all database models
 */

import { Request, Response } from 'express';
import { Usuario } from '../models/user.model.js';
import { Pelicula } from '../models/pelicula.model.js';
import { Serie } from '../models/series.model.js';
import { Capitulo } from '../models/capitulos.model.js';
import { Categoria } from '../models/categoria.model.js';
import { Plan } from '../models/plan.model.js';
import { Suscripcion } from '../models/suscripcion.model.js';
import { Favorito } from '../models/favorito.model.js';
import { Visualizacion } from '../models/visualizacion.model.js';
import { Sesion } from '../models/sesion.model.js';
import { Op, fn, col, literal } from 'sequelize';

export class StatsController {
  /**
   * Get general statistics for dashboard
   */
  static async getGeneralStats(req: Request, res: Response) {
    try {
      // Count totals
      const [
        totalUsuarios,
        totalPeliculas,
        totalSeries,
        totalCapitulos,
        totalCategorias,
        totalPlanes,
        totalSuscripciones,
        totalFavoritos,
        totalVisualizaciones
      ] = await Promise.all([
        Usuario.count(),
        Pelicula.count(),
        Serie.count(),
        Capitulo.count(),
        Categoria.count(),
        Plan.count(),
        Suscripcion.count(),
        Favorito.count(),
        Visualizacion.count()
      ]);

      // Users by type
      const usuariosPorTipo = await Usuario.findAll({
        attributes: [
          'tipo_user',
          [fn('COUNT', col('Usuario.id')), 'count']
        ],
        group: ['tipo_user'],
        raw: true
      });

      // Users by status (online in last 5 minutes)
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      const usuariosOnline = await Sesion.count({
        where: {
          ultimo_acceso: { [Op.gte]: fiveMinutesAgo }
        },
        distinct: true,
        col: 'usuario_id'
      });

      // Content by category
      const peliculasPorCategoria = await Pelicula.findAll({
        attributes: [
          'categoria_id',
          [fn('COUNT', col('Pelicula.id')), 'count']
        ],
        group: ['categoria_id'],
        include: [{
          model: Categoria,
          as: 'categoriaDePelicula',
          attributes: ['nombre']
        }],
        raw: true,
        nest: true
      });

      const seriesPorCategoria = await Serie.findAll({
        attributes: [
          'categoria_id',
          [fn('COUNT', col('Serie.id')), 'count']
        ],
        group: ['categoria_id'],
        include: [{
          model: Categoria,
          as: 'categoriaDeSerie',
          attributes: ['nombre']
        }],
        raw: true,
        nest: true
      });

      // Premium vs Free content
      const peliculasPremium = await Pelicula.count({ where: { es_premium: true } });
      const seriesPremium = await Serie.count({ where: { es_premium: true } });

      // Subscriptions by plan
      const suscripcionesPorPlan = await Suscripcion.findAll({
        attributes: [
          'plan_id',
          [fn('COUNT', col('Suscripcion.id')), 'count']
        ],
        group: ['plan_id'],
        include: [{
          model: Plan,
          as: 'planDeSuscripcion',
          attributes: ['nombre', 'precio']
        }],
        raw: true,
        nest: true
      });

      // Recent registrations (last 7 days)
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const registrosRecientes = await Usuario.count({
        where: {
          createdAt: { [Op.gte]: sevenDaysAgo }
        }
      });

      // Visualizations by day (last 7 days)
      const visualizacionesPorDia = await Visualizacion.findAll({
        attributes: [
          [fn('DATE', col('Visualizacion.createdAt')), 'fecha'],
          [fn('COUNT', col('Visualizacion.id')), 'count']
        ],
        where: {
          createdAt: { [Op.gte]: sevenDaysAgo }
        },
        group: [fn('DATE', col('Visualizacion.createdAt'))],
        order: [[fn('DATE', col('Visualizacion.createdAt')), 'ASC']],
        raw: true
      });

      // Top favorited content
      const topFavoritos = await Favorito.findAll({
        attributes: [
          'contenido_id',
          'tipo_contenido',
          [fn('COUNT', col('Favorito.id')), 'count']
        ],
        group: ['contenido_id', 'tipo_contenido'],
        order: [[fn('COUNT', col('Favorito.id')), 'DESC']],
        limit: 10,
        raw: true
      });

      res.json({
        success: true,
        data: {
          totales: {
            usuarios: totalUsuarios,
            peliculas: totalPeliculas,
            series: totalSeries,
            capitulos: totalCapitulos,
            categorias: totalCategorias,
            planes: totalPlanes,
            suscripciones: totalSuscripciones,
            favoritos: totalFavoritos,
            visualizaciones: totalVisualizaciones,
            contenidoTotal: totalPeliculas + totalSeries
          },
          usuarios: {
            porTipo: usuariosPorTipo,
            online: usuariosOnline,
            registrosRecientes
          },
          contenido: {
            peliculasPorCategoria,
            seriesPorCategoria,
            premium: {
              peliculas: peliculasPremium,
              series: seriesPremium,
              total: peliculasPremium + seriesPremium
            },
            gratuito: {
              peliculas: totalPeliculas - peliculasPremium,
              series: totalSeries - seriesPremium,
              total: (totalPeliculas - peliculasPremium) + (totalSeries - seriesPremium)
            }
          },
          suscripciones: {
            porPlan: suscripcionesPorPlan
          },
          actividad: {
            visualizacionesPorDia,
            topFavoritos
          }
        }
      });
    } catch (error) {
      console.error('Error getting stats:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener estadísticas',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get content distribution stats
   */
  static async getContentStats(req: Request, res: Response) {
    try {
      const categorias = await Categoria.findAll({
        where: { status: true },
        raw: true
      });

      const contentByCategory = await Promise.all(
        categorias.map(async (cat) => {
          const peliculas = await Pelicula.count({ where: { categoria_id: cat.id } });
          const series = await Serie.count({ where: { categoria_id: cat.id } });
          return {
            categoria: cat.nombre,
            categoria_id: cat.id,
            peliculas,
            series,
            total: peliculas + series
          };
        })
      );

      // Average ratings
      const avgRatingPeliculas = await Pelicula.findOne({
        attributes: [[fn('AVG', col('puntuacion')), 'avgRating']],
        raw: true
      });

      const avgRatingSeries = await Serie.findOne({
        attributes: [[fn('AVG', col('puntuacion')), 'avgRating']],
        raw: true
      });

      // Content by year
      const peliculasPorAnio = await Pelicula.findAll({
        attributes: [
          'anio',
          [fn('COUNT', col('Pelicula.id')), 'count']
        ],
        group: ['anio'],
        order: [['anio', 'DESC']],
        limit: 10,
        raw: true
      });

      const seriesPorAnio = await Serie.findAll({
        attributes: [
          'anio',
          [fn('COUNT', col('Serie.id')), 'count']
        ],
        group: ['anio'],
        order: [['anio', 'DESC']],
        limit: 10,
        raw: true
      });

      res.json({
        success: true,
        data: {
          porCategoria: contentByCategory,
          promedioRating: {
            peliculas: avgRatingPeliculas,
            series: avgRatingSeries
          },
          porAnio: {
            peliculas: peliculasPorAnio,
            series: seriesPorAnio
          }
        }
      });
    } catch (error) {
      console.error('Error getting content stats:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener estadísticas de contenido'
      });
    }
  }

  /**
   * Get user statistics
   */
  static async getUserStats(req: Request, res: Response) {
    try {
      // Users created per month (last 6 months)
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

      // Use DATE_FORMAT for MySQL instead of strftime (SQLite)
      const usuariosPorMes = await Usuario.findAll({
        attributes: [
          [fn('DATE_FORMAT', col('Usuario.createdAt'), '%Y-%m'), 'mes'],
          [fn('COUNT', col('Usuario.id')), 'count']
        ],
        where: {
          createdAt: { [Op.gte]: sixMonthsAgo }
        },
        group: [fn('DATE_FORMAT', col('Usuario.createdAt'), '%Y-%m')],
        order: [[fn('DATE_FORMAT', col('Usuario.createdAt'), '%Y-%m'), 'ASC']],
        raw: true
      });

      // Active users (with session in last 30 days)
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const usuariosActivos = await Sesion.count({
        where: {
          ultimo_acceso: { [Op.gte]: thirtyDaysAgo }
        },
        distinct: true,
        col: 'usuario_id'
      });

      // Users with active subscription
      const usuariosConSuscripcion = await Suscripcion.count({
        where: {
          status: true
        },
        distinct: true,
        col: 'usuario_id'
      });

      res.json({
        success: true,
        data: {
          porMes: usuariosPorMes,
          activos: usuariosActivos,
          conSuscripcion: usuariosConSuscripcion
        }
      });
    } catch (error) {
      console.error('Error getting user stats:', error);
      res.status(500).json({
        success: false,
        message: 'Error al obtener estadísticas de usuarios'
      });
    }
  }
}
