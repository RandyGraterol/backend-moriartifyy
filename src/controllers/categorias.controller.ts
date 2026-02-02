import { Request, Response } from 'express';
import { Categoria, Pelicula, Serie } from '@models/index.js';

export class CategoriasController {
  /**
   * GET /categorias – Obtener todas las categorías (admin)
   */
  static getCategorias = async (_req: Request, res: Response): Promise<any> => {
    try {
      const cats = await Categoria.findAll({ order: [['nombre', 'ASC']] });
      res.json({ success: true, data: cats });
    } catch (err) {
      console.error('[CategoriasController] getCategorias', err);
      res.status(500).json({ success: false, error: 'Error al obtener categorías' });
    }
  };

  /**
   * GET /categorias/activas – Obtener solo categorías activas (para clientes)
   */
  static getCategoriasActivas = async (_req: Request, res: Response): Promise<any> => {
    try {
      const cats = await Categoria.findAll({
        where: { status: true },
        order: [['nombre', 'ASC']],
      });
      res.json({ success: true, data: cats });
    } catch (err) {
      console.error('[CategoriasController] getCategoriasActivas', err);
      res.status(500).json({ success: false, error: 'Error al obtener categorías' });
    }
  };

  /**
   * GET /categorias/:id – Obtener una categoría por ID con conteo de contenido
   */
  static getCategoriaById = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const categoria = await Categoria.findByPk(id);

      if (!categoria) {
        return res.status(404).json({ success: false, error: 'Categoría no encontrada' });
      }

      const peliculasCount = await Pelicula.count({ where: { categoria_id: id } });
      const seriesCount = await Serie.count({ where: { categoria_id: id } });

      res.json({
        success: true,
        data: {
          ...categoria.toJSON(),
          peliculasCount,
          seriesCount,
          totalContenido: peliculasCount + seriesCount,
        },
      });
    } catch (err) {
      console.error('[CategoriasController] getCategoriaById', err);
      res.status(500).json({ success: false, error: 'Error al obtener categoría' });
    }
  };


  /**
   * POST /categorias – Crear nueva categoría
   */
  static createCategoria = async (req: Request, res: Response): Promise<any> => {
    try {
      const { nombre, descripcion = '' } = req.body;

      if (!nombre || nombre.trim() === '') {
        return res.status(400).json({
          success: false,
          error: 'El nombre de la categoría es requerido',
        });
      }

      const existingCat = await Categoria.findOne({
        where: { nombre: nombre.trim() },
      });

      if (existingCat) {
        return res.status(409).json({
          success: false,
          error: 'Ya existe una categoría con ese nombre',
        });
      }

      const categoria = await Categoria.create({
        nombre: nombre.trim(),
        descripcion,
        status: true,
      });

      res.status(201).json({
        success: true,
        message: 'Categoría creada exitosamente',
        data: categoria,
      });
    } catch (err) {
      console.error('[CategoriasController] createCategoria', err);
      res.status(500).json({ success: false, error: 'Error al crear categoría' });
    }
  };

  /**
   * PUT /categorias/:id – Actualizar categoría
   */
  static updateCategoria = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const { nombre, descripcion, status } = req.body;

      const categoria = await Categoria.findByPk(id);
      if (!categoria) {
        return res.status(404).json({ success: false, error: 'Categoría no encontrada' });
      }

      if (nombre && nombre.trim() !== categoria.nombre) {
        const existingCat = await Categoria.findOne({
          where: { nombre: nombre.trim() },
        });

        if (existingCat) {
          return res.status(409).json({
            success: false,
            error: 'Ya existe una categoría con ese nombre',
          });
        }
      }

      const updateData: Partial<Categoria> = {};
      if (nombre !== undefined) updateData.nombre = nombre.trim();
      if (descripcion !== undefined) updateData.descripcion = descripcion;
      if (status !== undefined) updateData.status = status;

      await categoria.update(updateData);

      res.json({
        success: true,
        message: 'Categoría actualizada exitosamente',
        data: categoria,
      });
    } catch (err) {
      console.error('[CategoriasController] updateCategoria', err);
      res.status(500).json({ success: false, error: 'Error al actualizar categoría' });
    }
  };


  /**
   * PATCH /categorias/:id/toggle – Activar/Desactivar categoría
   */
  static toggleCategoriaStatus = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const categoria = await Categoria.findByPk(id);

      if (!categoria) {
        return res.status(404).json({ success: false, error: 'Categoría no encontrada' });
      }

      await categoria.update({ status: !categoria.status });

      res.json({
        success: true,
        message: `Categoría ${categoria.status ? 'activada' : 'desactivada'} exitosamente`,
        data: categoria,
      });
    } catch (err) {
      console.error('[CategoriasController] toggleCategoriaStatus', err);
      res.status(500).json({ success: false, error: 'Error al cambiar estado de categoría' });
    }
  };

  /**
   * DELETE /categorias/:id – Eliminar categoría
   */
  static deleteCategoria = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const { force = false, reasignarA } = req.body;

      const categoria = await Categoria.findByPk(id);
      if (!categoria) {
        return res.status(404).json({ success: false, error: 'Categoría no encontrada' });
      }

      const peliculasCount = await Pelicula.count({ where: { categoria_id: id } });
      const seriesCount = await Serie.count({ where: { categoria_id: id } });
      const totalContenido = peliculasCount + seriesCount;

      if (totalContenido > 0 && !force && !reasignarA) {
        return res.status(400).json({
          success: false,
          error: 'La categoría tiene contenido asociado',
          details: {
            peliculasCount,
            seriesCount,
            totalContenido,
            message: 'Proporcione "force: true" para eliminar en cascada o "reasignarA: <id>" para reasignar',
          },
        });
      }

      if (reasignarA && totalContenido > 0) {
        const categoriaDestino = await Categoria.findByPk(reasignarA);
        if (!categoriaDestino) {
          return res.status(400).json({
            success: false,
            error: 'La categoría de destino no existe',
          });
        }

        await Pelicula.update({ categoria_id: reasignarA }, { where: { categoria_id: id } });
        await Serie.update({ categoria_id: reasignarA }, { where: { categoria_id: id } });
      }

      await categoria.destroy();

      res.json({
        success: true,
        message: 'Categoría eliminada exitosamente',
        deletedId: id,
        contenidoReasignado: reasignarA ? totalContenido : 0,
      });
    } catch (err) {
      console.error('[CategoriasController] deleteCategoria', err);
      res.status(500).json({ success: false, error: 'Error al eliminar categoría' });
    }
  };
}
