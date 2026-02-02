import { Request, Response } from 'express';
import { Suscripcion, Usuario, Plan } from '@models/index.js';
import { AuthRequest } from '@middlewares/auth.js';
import { Op } from 'sequelize';
import bcrypt from 'bcryptjs';

export class SuscripcionesController {
  
  // Obtener todas las suscripciones (pagos)
  static getSuscripciones = async (req: Request, res: Response): Promise<any> => {
    try {
      console.log('[SuscripcionesController] getSuscripciones - inicio');
      
      const { estado_pago } = req.query;
      
      const whereClause: any = {};
      if (estado_pago && estado_pago !== 'all') {
        whereClause.estado_pago = estado_pago;
      }
      
      const suscripciones = await Suscripcion.findAll({
        where: whereClause,
        include: [
          {
            model: Usuario,
            as: 'usuarioDeSuscripcion',
            attributes: ['id', 'nombre', 'apellido', 'correo', 'telefono', 'cedula']
          },
          {
            model: Plan,
            as: 'planDeSuscripcion',
            attributes: ['id', 'nombre', 'precio', 'duracion_dias']
          }
        ],
        order: [['createdAt', 'DESC']]
      });
      
      const formattedSuscripciones = suscripciones.map((s: any) => ({
        id: s.id,
        titulo: s.titulo,
        status: s.status,
        fecha_inicio: s.fecha_inicio,
        fecha_fin: s.fecha_fin,
        metodo_pago: s.metodo_pago,
        comprobante: s.comprobante,
        monto: s.monto,
        referencia_pago: s.referencia_pago,
        estado_pago: s.estado_pago,
        notas_admin: s.notas_admin,
        fecha_pago: s.fecha_pago,
        usuario: s.usuarioDeSuscripcion ? {
          id: s.usuarioDeSuscripcion.id,
          nombre: `${s.usuarioDeSuscripcion.nombre} ${s.usuarioDeSuscripcion.apellido}`,
          correo: s.usuarioDeSuscripcion.correo,
          telefono: s.usuarioDeSuscripcion.telefono,
          cedula: s.usuarioDeSuscripcion.cedula
        } : null,
        plan: s.planDeSuscripcion || null,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt
      }));
      
      console.log('[SuscripcionesController] getSuscripciones - total:', formattedSuscripciones.length);
      res.json({ 
        success: true,
        data: formattedSuscripciones 
      });
    } catch (error) {
      console.error('Error al obtener suscripciones:', error);
      res.status(500).json({ 
        success: false,
        error: 'Error al obtener suscripciones' 
      });
    }
  };

  // ============ SOLICITUD PÚBLICA DE SUSCRIPCIÓN ============
  
  // Solicitar suscripción desde el landing page (público)
  static solicitarSuscripcion = async (req: Request, res: Response): Promise<any> => {
    try {
      console.log('[SuscripcionesController] solicitarSuscripcion - inicio');
      const { 
        nombre, 
        apellido, 
        email, 
        telefono, 
        cedula,
        plan_id, 
        metodo_pago,
        referencia_pago
      } = req.body;
      
      // Validar campos requeridos
      if (!nombre || !apellido || !email || !plan_id || !metodo_pago) {
        return res.status(400).json({ 
          success: false,
          error: 'Faltan campos requeridos: nombre, apellido, email, plan_id, metodo_pago' 
        });
      }
      
      // Verificar que el plan existe
      const plan = await Plan.findByPk(plan_id);
      if (!plan) {
        return res.status(404).json({ 
          success: false,
          error: 'Plan no encontrado' 
        });
      }
      
      // Buscar si el usuario ya existe por email
      let usuario = await Usuario.findOne({ where: { correo: email } });
      let esUsuarioNuevo = false;
      let tempPassword = '';
      
      if (!usuario) {
        // Crear nuevo usuario con contraseña temporal
        tempPassword = Math.random().toString(36).slice(-8);
        const hashedPassword = await bcrypt.hash(tempPassword, 10);
        
        usuario = await Usuario.create({
          nombre,
          apellido,
          correo: email,
          telefono: telefono || '',
          cedula: cedula || `TEMP-${Date.now()}`,
          password: hashedPassword,
          tipo_user: 'cliente',
          status: true
        });
        
        esUsuarioNuevo = true;
        console.log('[SuscripcionesController] Usuario creado:', usuario.id);
      }
      
      // Manejar el comprobante si viene como archivo
      let comprobantePath = '';
      if (req.file) {
        comprobantePath = `comprobantes/${req.file.filename}`;
      }
      
      // Crear la solicitud de suscripción (pendiente de aprobación)
      const nuevaSuscripcion = await Suscripcion.create({
        usuario_id: usuario.id,
        plan_id,
        titulo: plan.nombre,
        status: false, // No activa hasta que se apruebe el pago
        metodo_pago,
        comprobante: comprobantePath,
        monto: plan.precio,
        referencia_pago: referencia_pago || '',
        estado_pago: 'pendiente',
        fecha_pago: new Date()
      });
      
      console.log('[SuscripcionesController] Solicitud creada:', nuevaSuscripcion.id);
      
      res.status(201).json({ 
        success: true,
        message: 'Solicitud de suscripción enviada. Será revisada por nuestro equipo.',
        data: {
          id: nuevaSuscripcion.id,
          plan: plan.nombre,
          monto: plan.precio,
          estado: 'pendiente',
          esUsuarioNuevo,
          usuario_id: usuario.id,
          email: usuario.correo
        }
      });
    } catch (error: any) {
      console.error('Error al solicitar suscripción:', error);
      res.status(500).json({ 
        success: false,
        error: error.message || 'Error al procesar la solicitud' 
      });
    }
  };

  // Aprobar pago de suscripción (admin)
  static aprobarPago = async (req: Request, res: Response): Promise<any> => {
    try {
      console.log('[SuscripcionesController] aprobarPago - inicio');
      const { id } = req.params;
      const { notas_admin } = req.body;
      
      const suscripcion = await Suscripcion.findByPk(id, {
        include: [{ model: Plan, as: 'planDeSuscripcion' }]
      });
      
      if (!suscripcion) {
        return res.status(404).json({ 
          success: false,
          error: 'Suscripción no encontrada' 
        });
      }
      
      if (suscripcion.estado_pago === 'aprobado') {
        return res.status(400).json({ 
          success: false,
          error: 'Esta suscripción ya fue aprobada' 
        });
      }
      
      // Calcular fechas
      const fechaInicio = new Date();
      const fechaFin = new Date(fechaInicio);
      const plan = (suscripcion as any).planDeSuscripcion;
      if (plan) {
        fechaFin.setDate(fechaFin.getDate() + plan.duracion_dias);
      } else {
        fechaFin.setDate(fechaFin.getDate() + 30); // Default 30 días
      }
      
      // Desactivar suscripciones anteriores del usuario
      await Suscripcion.update(
        { status: false },
        { where: { usuario_id: suscripcion.usuario_id, status: true } }
      );
      
      // Aprobar la suscripción
      await suscripcion.update({
        estado_pago: 'aprobado',
        status: true,
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin,
        notas_admin: notas_admin || 'Pago aprobado'
      });
      
      console.log('[SuscripcionesController] Pago aprobado:', id);
      
      res.json({ 
        success: true,
        message: 'Pago aprobado exitosamente. La suscripción está activa.',
        data: {
          id: suscripcion.id,
          estado_pago: 'aprobado',
          fecha_inicio: fechaInicio,
          fecha_fin: fechaFin
        }
      });
    } catch (error) {
      console.error('Error al aprobar pago:', error);
      res.status(500).json({ 
        success: false,
        error: 'Error al aprobar el pago' 
      });
    }
  };

  // Rechazar pago de suscripción (admin)
  static rechazarPago = async (req: Request, res: Response): Promise<any> => {
    try {
      console.log('[SuscripcionesController] rechazarPago - inicio');
      const { id } = req.params;
      const { notas_admin } = req.body;
      
      const suscripcion = await Suscripcion.findByPk(id);
      
      if (!suscripcion) {
        return res.status(404).json({ 
          success: false,
          error: 'Suscripción no encontrada' 
        });
      }
      
      await suscripcion.update({
        estado_pago: 'rechazado',
        status: false,
        notas_admin: notas_admin || 'Pago rechazado'
      });
      
      console.log('[SuscripcionesController] Pago rechazado:', id);
      
      res.json({ 
        success: true,
        message: 'Pago rechazado.',
        data: {
          id: suscripcion.id,
          estado_pago: 'rechazado'
        }
      });
    } catch (error) {
      console.error('Error al rechazar pago:', error);
      res.status(500).json({ 
        success: false,
        error: 'Error al rechazar el pago' 
      });
    }
  };

  // Obtener estadísticas de pagos (admin)
  static getEstadisticasPagos = async (req: Request, res: Response): Promise<any> => {
    try {
      const pendientes = await Suscripcion.count({ where: { estado_pago: 'pendiente' } });
      const aprobados = await Suscripcion.count({ where: { estado_pago: 'aprobado' } });
      const rechazados = await Suscripcion.count({ where: { estado_pago: 'rechazado' } });
      const activas = await Suscripcion.count({ where: { status: true } });
      
      // Ingresos del mes actual
      const inicioMes = new Date();
      inicioMes.setDate(1);
      inicioMes.setHours(0, 0, 0, 0);
      
      const suscripcionesMes = await Suscripcion.findAll({
        where: {
          estado_pago: 'aprobado',
          createdAt: { [Op.gte]: inicioMes }
        }
      });
      
      const ingresosMes = suscripcionesMes.reduce((acc: number, s: any) => acc + (parseFloat(s.monto) || 0), 0);
      
      res.json({
        success: true,
        data: {
          pendientes,
          aprobados,
          rechazados,
          activas,
          ingresosMes: ingresosMes.toFixed(2)
        }
      });
    } catch (error) {
      console.error('Error al obtener estadísticas:', error);
      res.status(500).json({ 
        success: false,
        error: 'Error al obtener estadísticas' 
      });
    }
  };
  
  // Obtener una suscripción por ID
  static getSuscripcionById = async (req: Request, res: Response): Promise<any> => {
    try {
      console.log('[SuscripcionesController] getSuscripcionById - inicio');
      const { id } = req.params;
      
      const suscripcion: any = await Suscripcion.findByPk(id, {
        include: [
          {
            model: Usuario,
            as: 'usuarioDeSuscripcion',
            attributes: ['id', 'nombre', 'apellido', 'correo', 'cedula', 'telefono']
          },
          {
            model: Plan,
            as: 'planDeSuscripcion'
          }
        ]
      });
      
      if (!suscripcion) {
        return res.status(404).json({ 
          success: false,
          error: 'Suscripción no encontrada' 
        });
      }
      
      const formattedSuscripcion = {
        id: suscripcion.id,
        titulo: suscripcion.titulo,
        status: suscripcion.status,
        fecha_inicio: suscripcion.fecha_inicio,
        fecha_fin: suscripcion.fecha_fin,
        usuario: suscripcion.usuarioDeSuscripcion ? {
          id: suscripcion.usuarioDeSuscripcion.id,
          nombre: `${suscripcion.usuarioDeSuscripcion.nombre} ${suscripcion.usuarioDeSuscripcion.apellido}`,
          correo: suscripcion.usuarioDeSuscripcion.correo,
          cedula: suscripcion.usuarioDeSuscripcion.cedula,
          telefono: suscripcion.usuarioDeSuscripcion.telefono
        } : null,
        plan: suscripcion.planDeSuscripcion || null,
        createdAt: suscripcion.createdAt,
        updatedAt: suscripcion.updatedAt
      };
      
      console.log('[SuscripcionesController] getSuscripcionById - encontrada');
      res.json({ 
        success: true,
        data: formattedSuscripcion 
      });
    } catch (error) {
      console.error('Error al obtener suscripción:', error);
      res.status(500).json({ 
        success: false,
        error: 'Error al obtener suscripción' 
      });
    }
  };

  
  // Crear una nueva suscripción con cálculo automático de fecha_fin
  static createSuscripcion = async (req: Request, res: Response): Promise<any> => {
    try {
      console.log('[SuscripcionesController] createSuscripcion - inicio');
      const { usuario_id, plan_id, fecha_inicio } = req.body;
      
      // Validar campos requeridos
      if (!usuario_id || !plan_id) {
        return res.status(400).json({ 
          success: false,
          error: 'Se requieren usuario_id y plan_id' 
        });
      }
      
      // Verificar que el usuario existe
      const usuario = await Usuario.findByPk(usuario_id);
      if (!usuario) {
        return res.status(404).json({ 
          success: false,
          error: 'Usuario no encontrado' 
        });
      }
      
      // Verificar que el plan existe
      const plan = await Plan.findByPk(plan_id);
      if (!plan) {
        return res.status(404).json({ 
          success: false,
          error: 'Plan no encontrado' 
        });
      }
      
      // Calcular fecha_fin basado en duracion_dias del plan
      const fechaInicio = fecha_inicio ? new Date(fecha_inicio) : new Date();
      const fechaFin = new Date(fechaInicio);
      fechaFin.setDate(fechaFin.getDate() + plan.duracion_dias);
      
      // Verificar si ya existe una suscripción activa para este usuario
      const suscripcionExistente = await Suscripcion.findOne({
        where: { 
          usuario_id,
          status: true
        }
      });
      
      if (suscripcionExistente) {
        // Desactivar la suscripción anterior
        await suscripcionExistente.update({ status: false });
        console.log('[SuscripcionesController] createSuscripcion - suscripción anterior desactivada');
      }
      
      // Crear la nueva suscripción
      const nuevaSuscripcion = await Suscripcion.create({
        usuario_id,
        plan_id,
        titulo: plan.nombre,
        status: true,
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin
      });
      
      // Recargar con relaciones
      const suscripcionCompleta: any = await Suscripcion.findByPk(nuevaSuscripcion.id, {
        include: [
          {
            model: Usuario,
            as: 'usuarioDeSuscripcion',
            attributes: ['id', 'nombre', 'apellido', 'correo']
          },
          {
            model: Plan,
            as: 'planDeSuscripcion'
          }
        ]
      });
      
      console.log('[SuscripcionesController] createSuscripcion - creada exitosamente');
      res.status(201).json({ 
        success: true,
        message: 'Suscripción creada exitosamente',
        data: {
          id: suscripcionCompleta.id,
          titulo: suscripcionCompleta.titulo,
          status: suscripcionCompleta.status,
          fecha_inicio: suscripcionCompleta.fecha_inicio,
          fecha_fin: suscripcionCompleta.fecha_fin,
          usuario: suscripcionCompleta.usuarioDeSuscripcion ? {
            id: suscripcionCompleta.usuarioDeSuscripcion.id,
            nombre: `${suscripcionCompleta.usuarioDeSuscripcion.nombre} ${suscripcionCompleta.usuarioDeSuscripcion.apellido}`,
            correo: suscripcionCompleta.usuarioDeSuscripcion.correo
          } : null,
          plan: suscripcionCompleta.planDeSuscripcion || null
        }
      });
    } catch (error) {
      console.error('Error al crear suscripción:', error);
      res.status(500).json({ 
        success: false,
        error: 'Error al crear suscripción' 
      });
    }
  };

  
  // Actualizar una suscripción
  static updateSuscripcion = async (req: Request, res: Response): Promise<any> => {
    try {
      console.log('[SuscripcionesController] updateSuscripcion - inicio');
      const { id } = req.params;
      const { plan_id, fecha_inicio, fecha_fin, status } = req.body;
      
      const suscripcion = await Suscripcion.findByPk(id);
      
      if (!suscripcion) {
        return res.status(404).json({ 
          success: false,
          error: 'Suscripción no encontrada' 
        });
      }
      
      const updateData: any = {};
      
      // Si se cambia el plan, recalcular fecha_fin
      if (plan_id && plan_id !== suscripcion.plan_id) {
        const plan = await Plan.findByPk(plan_id);
        if (!plan) {
          return res.status(404).json({ 
            success: false,
            error: 'Plan no encontrado' 
          });
        }
        
        updateData.plan_id = plan_id;
        updateData.titulo = plan.nombre;
        
        // Recalcular fecha_fin si hay fecha_inicio
        const fechaInicioBase = fecha_inicio ? new Date(fecha_inicio) : suscripcion.fecha_inicio;
        const nuevaFechaFin = new Date(fechaInicioBase);
        nuevaFechaFin.setDate(nuevaFechaFin.getDate() + plan.duracion_dias);
        updateData.fecha_fin = nuevaFechaFin;
      }
      
      if (fecha_inicio !== undefined) {
        updateData.fecha_inicio = new Date(fecha_inicio);
        
        // Si se cambia fecha_inicio y hay un plan, recalcular fecha_fin
        if (!plan_id && suscripcion.plan_id) {
          const plan = await Plan.findByPk(suscripcion.plan_id);
          if (plan) {
            const nuevaFechaFin = new Date(fecha_inicio);
            nuevaFechaFin.setDate(nuevaFechaFin.getDate() + plan.duracion_dias);
            updateData.fecha_fin = nuevaFechaFin;
          }
        }
      }
      
      if (fecha_fin !== undefined && !updateData.fecha_fin) {
        updateData.fecha_fin = new Date(fecha_fin);
      }
      
      if (status !== undefined) {
        updateData.status = status;
      }
      
      await suscripcion.update(updateData);
      
      // Recargar con relaciones
      const suscripcionActualizada: any = await Suscripcion.findByPk(id, {
        include: [
          {
            model: Usuario,
            as: 'usuarioDeSuscripcion',
            attributes: ['id', 'nombre', 'apellido', 'correo']
          },
          {
            model: Plan,
            as: 'planDeSuscripcion'
          }
        ]
      });
      
      console.log('[SuscripcionesController] updateSuscripcion - actualizada');
      res.json({ 
        success: true,
        message: 'Suscripción actualizada exitosamente',
        data: {
          id: suscripcionActualizada.id,
          titulo: suscripcionActualizada.titulo,
          status: suscripcionActualizada.status,
          fecha_inicio: suscripcionActualizada.fecha_inicio,
          fecha_fin: suscripcionActualizada.fecha_fin,
          usuario: suscripcionActualizada.usuarioDeSuscripcion ? {
            id: suscripcionActualizada.usuarioDeSuscripcion.id,
            nombre: `${suscripcionActualizada.usuarioDeSuscripcion.nombre} ${suscripcionActualizada.usuarioDeSuscripcion.apellido}`,
            correo: suscripcionActualizada.usuarioDeSuscripcion.correo
          } : null,
          plan: suscripcionActualizada.planDeSuscripcion || null
        }
      });
    } catch (error) {
      console.error('Error al actualizar suscripción:', error);
      res.status(500).json({ 
        success: false,
        error: 'Error al actualizar suscripción' 
      });
    }
  };

  
  // Eliminar una suscripción
  static deleteSuscripcion = async (req: Request, res: Response): Promise<any> => {
    try {
      console.log('[SuscripcionesController] deleteSuscripcion - inicio');
      const { id } = req.params;
      
      const suscripcion = await Suscripcion.findByPk(id);
      
      if (!suscripcion) {
        return res.status(404).json({ 
          success: false,
          error: 'Suscripción no encontrada' 
        });
      }
      
      await suscripcion.destroy();
      
      console.log('[SuscripcionesController] deleteSuscripcion - eliminada');
      res.json({ 
        success: true,
        message: 'Suscripción eliminada exitosamente',
        deletedId: id
      });
    } catch (error) {
      console.error('Error al eliminar suscripción:', error);
      res.status(500).json({ 
        success: false,
        error: 'Error al eliminar suscripción' 
      });
    }
  };
  
  // Verificar y actualizar suscripciones expiradas
  static checkExpiredSuscripciones = async (req: Request, res: Response): Promise<any> => {
    try {
      console.log('[SuscripcionesController] checkExpiredSuscripciones - inicio');
      
      const fechaActual = new Date();
      
      // Buscar suscripciones activas que ya expiraron
      const suscripcionesExpiradas = await Suscripcion.findAll({
        where: {
          status: true,
          fecha_fin: {
            [Op.lt]: fechaActual
          }
        }
      });
      
      if (suscripcionesExpiradas.length === 0) {
        return res.json({ 
          success: true,
          message: 'No hay suscripciones expiradas',
          count: 0
        });
      }
      
      // Desactivar todas las suscripciones expiradas
      await Promise.all(
        suscripcionesExpiradas.map((s: any) => s.update({ status: false }))
      );
      
      console.log('[SuscripcionesController] checkExpiredSuscripciones - actualizadas:', suscripcionesExpiradas.length);
      res.json({ 
        success: true,
        message: `${suscripcionesExpiradas.length} suscripción(es) expirada(s) desactivada(s)`,
        count: suscripcionesExpiradas.length
      });
    } catch (error) {
      console.error('Error al verificar suscripciones expiradas:', error);
      res.status(500).json({ 
        success: false,
        error: 'Error al verificar suscripciones expiradas' 
      });
    }
  };
  
  // Obtener suscripción de un usuario específico
  static getSuscripcionByUsuario = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      console.log('[SuscripcionesController] getSuscripcionByUsuario - inicio');
      const { id } = req.params;
      const currentUserId = req.user?.id;
      
      // Verificar que el usuario solo pueda ver su propia suscripción (a menos que sea admin)
      if (req.user?.tipo_user !== 'admin' && currentUserId?.toString() !== id) {
        return res.status(403).json({ 
          success: false,
          error: 'No tienes permiso para ver esta suscripción' 
        });
      }
      
      const suscripcion: any = await Suscripcion.findOne({
        where: { 
          usuario_id: id,
          status: true
        },
        include: [
          {
            model: Plan,
            as: 'planDeSuscripcion'
          }
        ],
        order: [['createdAt', 'DESC']]
      });
      
      if (!suscripcion) {
        return res.json({ 
          success: true,
          message: 'Usuario sin suscripción activa',
          data: null
        });
      }
      
      // Verificar si la suscripción está expirada
      const fechaActual = new Date();
      const estaExpirada = new Date(suscripcion.fecha_fin) < fechaActual;
      
      if (estaExpirada && suscripcion.status) {
        await suscripcion.update({ status: false });
        return res.json({ 
          success: true,
          message: 'Suscripción expirada',
          data: null
        });
      }
      
      const formattedSuscripcion = {
        id: suscripcion.id,
        titulo: suscripcion.titulo,
        status: suscripcion.status,
        fecha_inicio: suscripcion.fecha_inicio,
        fecha_fin: suscripcion.fecha_fin,
        plan: suscripcion.planDeSuscripcion || null,
        dias_restantes: Math.ceil((new Date(suscripcion.fecha_fin).getTime() - fechaActual.getTime()) / (1000 * 60 * 60 * 24))
      };
      
      console.log('[SuscripcionesController] getSuscripcionByUsuario - encontrada');
      res.json({ 
        success: true,
        data: formattedSuscripcion 
      });
    } catch (error) {
      console.error('Error al obtener suscripción del usuario:', error);
      res.status(500).json({ 
        success: false,
        error: 'Error al obtener suscripción del usuario' 
      });
    }
  };
}
