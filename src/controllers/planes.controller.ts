import { Request, Response } from 'express';
import { Plan, Suscripcion } from '@models/index.js';

export class PlanesController {
  /**
   * GET /planes – Obtener todos los planes
   */
  static getPlanes = async (_req: Request, res: Response): Promise<any> => {
    try {
      const planes = await Plan.findAll({
        order: [['precio', 'ASC']],
      });
      res.json({ success: true, data: planes });
    } catch (err) {
      console.error('[PlanesController] getPlanes', err);
      res.status(500).json({ success: false, error: 'Error al obtener planes' });
    }
  };

  /**
   * GET /planes/activos – Obtener solo planes activos (para clientes)
   */
  static getPlanesActivos = async (_req: Request, res: Response): Promise<any> => {
    try {
      const planes = await Plan.findAll({
        where: { status: true },
        order: [['precio', 'ASC']],
      });
      res.json({ success: true, data: planes });
    } catch (err) {
      console.error('[PlanesController] getPlanesActivos', err);
      res.status(500).json({ success: false, error: 'Error al obtener planes' });
    }
  };

  /**
   * GET /planes/:id – Obtener un plan por ID
   */
  static getPlanById = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const plan = await Plan.findByPk(id, {
        include: [
          {
            model: Suscripcion,
            as: 'suscripcionesDePlan',
            attributes: ['id', 'usuario_id', 'status'],
          },
        ],
      });

      if (!plan) {
        return res.status(404).json({ success: false, error: 'Plan no encontrado' });
      }

      res.json({ success: true, data: plan });
    } catch (err) {
      console.error('[PlanesController] getPlanById', err);
      res.status(500).json({ success: false, error: 'Error al obtener plan' });
    }
  };

  /**
   * POST /planes – Crear nuevo plan
   */
  static createPlan = async (req: Request, res: Response): Promise<any> => {
    try {
      const {
        nombre,
        descripcion = '',
        precio,
        duracion_dias = 30,
        beneficios = [],
        contenido_premium = false,
        max_descargas = 0,
        max_dispositivos = 1,
        max_visualizaciones = 0,
        calidad_max = 'HD',
        nivel = 0,
      } = req.body;

      if (!nombre || precio === undefined) {
        return res.status(400).json({
          success: false,
          error: 'Campos requeridos: nombre, precio',
        });
      }

      // Validar que max_visualizaciones sea un número válido
      const maxVis = parseInt(max_visualizaciones, 10);
      if (isNaN(maxVis) || maxVis < 0) {
        return res.status(400).json({
          success: false,
          error: 'max_visualizaciones debe ser un número >= 0 (0 = ilimitado)',
        });
      }

      // Verificar nombre único
      const existingPlan = await Plan.findOne({ where: { nombre } });
      if (existingPlan) {
        return res.status(409).json({
          success: false,
          error: 'Ya existe un plan con ese nombre',
        });
      }

      const plan = await Plan.create({
        nombre,
        descripcion,
        precio: parseFloat(precio),
        duracion_dias: parseInt(duracion_dias, 10),
        beneficios,
        contenido_premium,
        max_descargas: parseInt(max_descargas, 10),
        max_dispositivos: parseInt(max_dispositivos, 10),
        max_visualizaciones: maxVis,
        calidad_max,
        nivel: parseInt(nivel, 10),
      });

      res.status(201).json({
        success: true,
        message: 'Plan creado exitosamente',
        data: plan,
      });
    } catch (err) {
      console.error('[PlanesController] createPlan', err);
      res.status(500).json({ success: false, error: 'Error al crear plan' });
    }
  };

  /**
   * PUT /planes/:id – Actualizar plan
   */
  static updatePlan = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const {
        nombre,
        descripcion,
        precio,
        duracion_dias,
        beneficios,
        contenido_premium,
        max_descargas,
        max_dispositivos,
        max_visualizaciones,
        calidad_max,
        status,
        nivel,
      } = req.body;

      const plan = await Plan.findByPk(id);
      if (!plan) {
        return res.status(404).json({ success: false, error: 'Plan no encontrado' });
      }

      // Verificar nombre único si se está cambiando
      if (nombre && nombre !== plan.nombre) {
        const existingPlan = await Plan.findOne({ where: { nombre } });
        if (existingPlan) {
          return res.status(409).json({
            success: false,
            error: 'Ya existe un plan con ese nombre',
          });
        }
      }

      // Actualizar solo los campos proporcionados
      const updateData: any = {};
      if (nombre !== undefined) updateData.nombre = nombre;
      if (descripcion !== undefined) updateData.descripcion = descripcion;
      if (precio !== undefined) updateData.precio = parseFloat(precio);
      if (duracion_dias !== undefined) updateData.duracion_dias = parseInt(duracion_dias, 10);
      if (beneficios !== undefined) updateData.beneficios = JSON.stringify(beneficios);
      if (contenido_premium !== undefined) updateData.contenido_premium = contenido_premium;
      if (max_descargas !== undefined) updateData.max_descargas = parseInt(max_descargas, 10);
      if (max_dispositivos !== undefined) updateData.max_dispositivos = parseInt(max_dispositivos, 10);
      if (max_visualizaciones !== undefined) updateData.max_visualizaciones = parseInt(max_visualizaciones, 10);
      if (calidad_max !== undefined) updateData.calidad_max = calidad_max;
      if (status !== undefined) updateData.status = status;
      if (nivel !== undefined) updateData.nivel = parseInt(nivel, 10);

      await plan.update(updateData);

      res.json({
        success: true,
        message: 'Plan actualizado exitosamente',
        data: plan,
      });
    } catch (err) {
      console.error('[PlanesController] updatePlan', err);
      res.status(500).json({ success: false, error: 'Error al actualizar plan' });
    }
  };

  /**
   * DELETE /planes/:id – Eliminar plan (soft delete cambiando status)
   */
  static deletePlan = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const plan = await Plan.findByPk(id);

      if (!plan) {
        return res.status(404).json({ success: false, error: 'Plan no encontrado' });
      }

      // Verificar si hay suscripciones activas
      const suscripcionesActivas = await Suscripcion.count({
        where: { plan_id: id, status: true },
      });

      if (suscripcionesActivas > 0) {
        return res.status(400).json({
          success: false,
          error: `No se puede eliminar el plan. Hay ${suscripcionesActivas} suscripciones activas.`,
        });
      }

      // Soft delete
      await plan.update({ status: false });

      res.json({
        success: true,
        message: 'Plan desactivado exitosamente',
        deletedId: id,
      });
    } catch (err) {
      console.error('[PlanesController] deletePlan', err);
      res.status(500).json({ success: false, error: 'Error al eliminar plan' });
    }
  };
}
