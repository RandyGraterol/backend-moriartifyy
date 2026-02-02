import { Router, Request, Response } from 'express';
import { Descarga, Suscripcion, Plan, Pelicula, Capitulo } from '../models/index.js';
import { requireAuth } from '../middlewares/auth.js';
import { checkDownloadPermission } from '../middlewares/downloadAccess.middleware.js';
import { Op } from 'sequelize';

const router = Router();

// Obtener estado de descargas del usuario
router.get('/estado', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.id;
    const mesActual = new Date().toISOString().slice(0, 7); // YYYY-MM

    // Obtener el plan activo del usuario
    const suscripcionActiva = await Suscripcion.findOne({
      where: {
        usuario_id: userId,
        status: true,
        estado_pago: 'aprobado',
        fecha_fin: { [Op.gte]: new Date() }
      },
      include: [{ model: Plan, as: 'planDeSuscripcion' }],
      order: [['fecha_fin', 'DESC']]
    });

    const planActivo = (suscripcionActiva as any)?.planDeSuscripcion || await Plan.findOne({ where: { nombre: 'Gratis' } });

    // Contar descargas del mes actual
    const descargasMes = await Descarga.count({
      where: {
        usuario_id: userId,
        mes_descarga: mesActual
      }
    });

    const maxDescargas = planActivo?.max_descargas ?? 0;
    const descargasRestantes = maxDescargas === -1 ? -1 : Math.max(0, maxDescargas - descargasMes);

    res.json({
      success: true,
      data: {
        plan: planActivo?.nombre || 'Gratis',
        maxDescargas: maxDescargas === -1 ? 'Ilimitadas' : maxDescargas,
        descargasUsadas: descargasMes,
        descargasRestantes: descargasRestantes === -1 ? 'Ilimitadas' : descargasRestantes,
        mesActual,
        puedeDescargar: maxDescargas === -1 || descargasMes < maxDescargas
      }
    });
  } catch (error: any) {
    console.error('Error obteniendo estado de descargas:', error);
    res.status(500).json({ success: false, message: 'Error al obtener estado de descargas' });
  }
});

// Registrar una descarga
router.post('/registrar', requireAuth, checkDownloadPermission, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.id;
    const { contenido_id, tipo_contenido } = req.body;

    if (!contenido_id || !tipo_contenido) {
      return res.status(400).json({ success: false, message: 'Faltan datos requeridos' });
    }

    if (!['pelicula', 'capitulo'].includes(tipo_contenido)) {
      return res.status(400).json({ success: false, message: 'Tipo de contenido inválido' });
    }

    const mesActual = new Date().toISOString().slice(0, 7);

    // Obtener el plan activo del usuario
    const suscripcionActiva = await Suscripcion.findOne({
      where: {
        usuario_id: userId,
        status: true,
        estado_pago: 'aprobado',
        fecha_fin: { [Op.gte]: new Date() }
      },
      include: [{ model: Plan, as: 'planDeSuscripcion' }],
      order: [['fecha_fin', 'DESC']]
    });

    const planActivo = (suscripcionActiva as any)?.planDeSuscripcion || await Plan.findOne({ where: { nombre: 'Gratis' } });
    const maxDescargas = planActivo?.max_descargas ?? 0;

    // Verificar si el plan permite descargas
    if (maxDescargas === 0) {
      return res.status(403).json({
        success: false,
        message: 'Tu plan no permite descargas. Actualiza tu plan para descargar contenido.',
        code: 'NO_DOWNLOADS_ALLOWED'
      });
    }

    // Contar descargas del mes actual
    const descargasMes = await Descarga.count({
      where: {
        usuario_id: userId,
        mes_descarga: mesActual
      }
    });

    // Verificar límite (si no es ilimitado)
    if (maxDescargas !== -1 && descargasMes >= maxDescargas) {
      return res.status(403).json({
        success: false,
        message: `Has alcanzado el límite de ${maxDescargas} descargas mensuales de tu plan ${planActivo?.nombre}.`,
        code: 'MAX_DOWNLOADS_REACHED',
        descargasUsadas: descargasMes,
        maxDescargas
      });
    }

    // Verificar que el contenido existe
    if (tipo_contenido === 'pelicula') {
      const pelicula = await Pelicula.findByPk(contenido_id);
      if (!pelicula) {
        return res.status(404).json({ success: false, message: 'Película no encontrada' });
      }
    } else {
      const capitulo = await Capitulo.findByPk(contenido_id);
      if (!capitulo) {
        return res.status(404).json({ success: false, message: 'Capítulo no encontrado' });
      }
    }

    // Verificar si ya descargó este contenido este mes
    const descargaExistente = await Descarga.findOne({
      where: {
        usuario_id: userId,
        contenido_id,
        tipo_contenido,
        mes_descarga: mesActual
      }
    });

    if (descargaExistente) {
      // Ya lo descargó, permitir sin contar de nuevo
      return res.json({
        success: true,
        message: 'Ya tienes este contenido descargado este mes',
        yaDescargado: true
      });
    }

    // Registrar la descarga
    await Descarga.create({
      usuario_id: userId,
      contenido_id,
      tipo_contenido,
      fecha_descarga: new Date(),
      mes_descarga: mesActual
    });

    const nuevasDescargasUsadas = descargasMes + 1;
    const descargasRestantes = maxDescargas === -1 ? -1 : maxDescargas - nuevasDescargasUsadas;

    res.json({
      success: true,
      message: 'Descarga registrada exitosamente',
      data: {
        descargasUsadas: nuevasDescargasUsadas,
        descargasRestantes: descargasRestantes === -1 ? 'Ilimitadas' : descargasRestantes,
        maxDescargas: maxDescargas === -1 ? 'Ilimitadas' : maxDescargas
      }
    });
  } catch (error: any) {
    console.error('Error registrando descarga:', error);
    res.status(500).json({ success: false, message: 'Error al registrar descarga' });
  }
});

// Obtener URL de descarga para un contenido
// Usa el campo urlDescarga si existe, sino intenta con urlVideo
router.get('/url/:tipo/:id', requireAuth, checkDownloadPermission, async (req: Request, res: Response) => {
  try {
    const { tipo, id } = req.params;
    
    if (!['pelicula', 'capitulo'].includes(tipo)) {
      return res.status(400).json({ success: false, message: 'Tipo de contenido inválido' });
    }

    let contenido: any = null;
    let titulo = '';

    if (tipo === 'pelicula') {
      contenido = await Pelicula.findByPk(id, {
        attributes: ['id', 'titulo', 'urlVideo', 'urlDescarga']
      });
      titulo = contenido?.titulo || 'pelicula';
    } else {
      contenido = await Capitulo.findByPk(id, {
        attributes: ['id', 'titulo', 'urlVideo', 'urlDescarga']
      });
      titulo = contenido?.titulo || 'capitulo';
    }

    if (!contenido) {
      return res.status(404).json({ success: false, message: 'Contenido no encontrado' });
    }

    // Priorizar urlDescarga sobre urlVideo
    const downloadUrl = contenido.urlDescarga || contenido.urlVideo;

    if (!downloadUrl) {
      return res.status(404).json({ success: false, message: 'No hay video disponible para descarga' });
    }

    // Si no hay urlDescarga y urlVideo es de iframe, no permitir descarga
    if (!contenido.urlDescarga && downloadUrl.includes('iframe.mediadelivery.net')) {
      return res.status(400).json({ 
        success: false, 
        message: 'Este contenido no tiene URL de descarga configurada. Solo está disponible para streaming.',
        code: 'NO_DOWNLOAD_URL'
      });
    }

    // Limpiar título para nombre de archivo
    const cleanTitle = titulo
      .replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ\s-]/g, '')
      .replace(/\s+/g, '_')
      .substring(0, 50);

    res.json({
      success: true,
      data: {
        downloadUrl,
        filename: `${cleanTitle}.mp4`
      }
    });
  } catch (error: any) {
    console.error('Error obteniendo URL de descarga:', error);
    res.status(500).json({ success: false, message: 'Error al obtener URL de descarga' });
  }
});

// Obtener historial de descargas del usuario
router.get('/historial', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user.id;
    const { mes } = req.query;
    
    const whereClause: any = { usuario_id: userId };
    if (mes) {
      whereClause.mes_descarga = mes;
    }

    const descargas = await Descarga.findAll({
      where: whereClause,
      order: [['fecha_descarga', 'DESC']],
      limit: 50
    });

    // Obtener información del contenido
    const descargasConInfo = await Promise.all(
      descargas.map(async (d: any) => {
        let contenido = null;
        if (d.tipo_contenido === 'pelicula') {
          contenido = await Pelicula.findByPk(d.contenido_id, {
            attributes: ['id', 'titulo', 'portada']
          });
        } else {
          contenido = await Capitulo.findByPk(d.contenido_id, {
            attributes: ['id', 'titulo', 'portada']
          });
        }
        return {
          id: d.id,
          tipo: d.tipo_contenido,
          fecha: d.fecha_descarga,
          contenido
        };
      })
    );

    res.json({
      success: true,
      data: descargasConInfo
    });
  } catch (error: any) {
    console.error('Error obteniendo historial:', error);
    res.status(500).json({ success: false, message: 'Error al obtener historial' });
  }
});

export default router;
