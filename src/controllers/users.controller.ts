import { Request, Response } from 'express';
import { Usuario, Suscripcion, Plan, Sesion } from '@models/index.js';
import { SuscripcionAttributes } from '@models/suscripcion.model.js';
//import { UsuarioAttributes } from '@/models/user.model.js';
import { AuthRequest } from "@middlewares/auth.js";
import { Op } from 'sequelize';

// Constante para el umbral de "en línea" (3 minutos)
const ONLINE_THRESHOLD_MINUTES = 3;

export class UsersController {
  
  // Método auxiliar para verificar si un usuario está en línea
  static async isUserOnline(userId: number): Promise<boolean> {
    const thresholdDate = new Date(Date.now() - ONLINE_THRESHOLD_MINUTES * 60 * 1000);
    
    const activeSessions = await Sesion.count({
      where: {
        usuario_id: userId,
        activa: true,
        ultimo_acceso: {
          [Op.gte]: thresholdDate
        }
      }
    });
    
    return activeSessions > 0;
  }
  
  static getUsuarios = async (req: Request, res: Response): Promise<any> => {
    try {
      console.log('[UsersController] getUsuarios - inicio');
      const usuarios = await Usuario.findAll({
        include: [
          {
            model: Suscripcion,
            as: 'suscripcionesDeUsuario', // ← Usar el alias definido en setupRelations
            attributes: ["id", "titulo", "status", "fecha_inicio", "fecha_fin"],
          },
        ],
        order: [["createdAt", "DESC"]],
      });
      
      // Calcular estado en línea para cada usuario
      const formattedUsers = await Promise.all(usuarios.map(async (u: any) => {
        const isOnline = await UsersController.isUserOnline(u.id);
        
        return {
          id: u.id,
          perfil: u.perfil,
          name: `${u.nombre} ${u.apellido}`,
          email: u.correo,
          cedula: u.cedula,
          telefono: u.telefono,
          tipo_user: u.tipo_user,
          status: u.status ? "Activo" : "Inactivo",
          lastActive: u.ultimo_acceso
            ? new Date(u.ultimo_acceso).toLocaleDateString("es-VE")
            : "N/A",
          joined: new Date(u.createdAt!).toLocaleDateString("es-VE"),
          plan:
            u.suscripcionesDeUsuario && u.suscripcionesDeUsuario.length > 0
              ? u.suscripcionesDeUsuario[0].titulo
              : "Gratis",
          is_online: isOnline,
        };
      }));
      
      console.log('[UsersController] getUsuarios - total:', formattedUsers.length);
      res.json({ data: formattedUsers });
    } catch (error) {
      console.error("Error al obtener usuarios:", error);
      res.status(500).json({ error: "Error al obtener usuarios" });
    }
  };
  
  // Obtener un usuario por ID con datos completos de suscripción y plan
  static getUsuarioById = async (req: Request, res: Response): Promise<any> => {
    try {
      console.log('[UsersController] getUsuarioById - inicio');
      const { id } = req.params;
      
      const usuario: any = await Usuario.findByPk(id, {
        include: [
          {
            model: Suscripcion,
            as: 'suscripcionesDeUsuario',
            attributes: ["id", "titulo", "status", "fecha_inicio", "fecha_fin", "plan_id"],
            include: [
              {
                model: Plan,
                as: 'planDeSuscripcion',
                attributes: ["id", "nombre", "descripcion", "precio", "duracion_dias", "beneficios", "contenido_premium", "max_descargas", "calidad_max"]
              }
            ]
          },
        ],
      });
      
      if (!usuario) {
        return res.status(404).json({ error: "Usuario no encontrado" });
      }
      
      const suscripcionActiva = usuario.suscripcionesDeUsuario && usuario.suscripcionesDeUsuario.length > 0
        ? usuario.suscripcionesDeUsuario[0]
        : null;
      
      const formattedUser = {
        id: usuario.id,
        perfil: usuario.perfil,
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        name: `${usuario.nombre} ${usuario.apellido}`,
        email: usuario.correo,
        cedula: usuario.cedula,
        telefono: usuario.telefono,
        tipo_user: usuario.tipo_user,
        status: usuario.status ? "Activo" : "Inactivo",
        lastActive: usuario.ultimo_acceso
          ? new Date(usuario.ultimo_acceso).toLocaleDateString("es-VE")
          : "N/A",
        joined: new Date(usuario.createdAt!).toLocaleDateString("es-VE"),
        plan: suscripcionActiva ? suscripcionActiva.titulo : "Gratis",
        suscripcion: suscripcionActiva ? {
          id: suscripcionActiva.id,
          titulo: suscripcionActiva.titulo,
          status: suscripcionActiva.status,
          fecha_inicio: suscripcionActiva.fecha_inicio,
          fecha_fin: suscripcionActiva.fecha_fin,
          plan: suscripcionActiva.planDeSuscripcion || null
        } : null
      };
      
      console.log('[UsersController] getUsuarioById - usuario encontrado');
      res.json({ data: formattedUser });
    } catch (error) {
      console.error("Error al obtener usuario:", error);
      res.status(500).json({ error: "Error al obtener usuario" });
    }
  };
  
  // Actualizar usuario
  static updateUsuario = async (req: Request, res: Response): Promise<any> => {
    try {
      console.log('[UsersController] updateUsuario - inicio');
      const { id } = req.params;
      const {nombre, apellido, cedula, correo, telefono, password, plan, tipo_user, fecha_inicio, fecha_fin } = req.body;
      
      // Si se envía una nueva imagen de perfil, se toma su nombre de archivo; de lo contrario, se conserva el existente
      const perfil: string | undefined = req.file ? req.file.filename : undefined;
      
      // Buscar el usuario existente
      const usuario = await Usuario.findByPk(id);
      
      if (!usuario) {
        return res.status(404).json({ error: "Usuario no encontrado" });
      }
      
      const updateDataUsuario: any = {};
      
      if(perfil !== undefined && perfil !== '') updateDataUsuario.perfil = perfil;
      if(nombre !== undefined && nombre !== '') updateDataUsuario.nombre = nombre;
      if(apellido !== undefined && apellido !== '') updateDataUsuario.apellido = apellido;
      if(cedula !== undefined && cedula !== '') updateDataUsuario.cedula = cedula;
      if(correo !== undefined && correo !== '') updateDataUsuario.correo = correo;
      if(telefono !== undefined && telefono !== '') updateDataUsuario.telefono = telefono;
      if (password !== undefined && password !== '') updateDataUsuario.password = password;
      if(tipo_user !== undefined && tipo_user !== '') updateDataUsuario.tipo_user = tipo_user;
      
      // Actualizar el usuario
      console.log('[UsersController] updateUsuario - datos a actualizar', updateDataUsuario);
      await usuario.update(updateDataUsuario,{where: { id }});
      
      // Actualizar o crear suscripción solo si se envía algún dato relacionado
      if (plan || fecha_inicio || fecha_fin) {
        let s = await Suscripcion.findOne({ where: { usuario_id: id } });

        const updateDataSuscription: Partial<SuscripcionAttributes> = {};
        if (plan) updateDataSuscription.titulo = plan;
        if (fecha_inicio) updateDataSuscription.fecha_inicio = new Date(fecha_inicio);
        if (fecha_fin) updateDataSuscription.fecha_fin = new Date(fecha_fin);
        if (Object.keys(updateDataSuscription).length > 0) updateDataSuscription.status = true;

        if (s) {
          await s.update(updateDataSuscription);
        } else if (plan && fecha_inicio && fecha_fin) {
          await Suscripcion.create({
            titulo: plan,
            status: true,
            usuario_id: usuario.id,
            fecha_inicio: new Date(fecha_inicio),
            fecha_fin: new Date(fecha_fin),
          });
        } else {
          console.log('[UsersController] updateUsuario - se omitió creación de suscripción por datos incompletos');
        }
      }
      
      // Recargar el usuario actualizado con sus relaciones
      const usuarioActualizado: any = await Usuario.findByPk(id, {
        include: [
          {
            model: Suscripcion,
            as: 'suscripcionesDeUsuario', // ← Usar el alias
            attributes: ["id", "titulo", "status", "fecha_inicio", "fecha_fin"],
          },
        ],
      });
      
      const formattedUser = {
        id: usuarioActualizado!.id,
        perfil: usuarioActualizado!.perfil,
        name: `${usuarioActualizado!.nombre} ${usuarioActualizado!.apellido}`,
        email: usuarioActualizado!.correo,
        cedula: usuarioActualizado!.cedula,
        telefono: usuarioActualizado!.telefono,
        tipo_user: usuarioActualizado!.tipo_user,
        status: usuarioActualizado!.status ? "Activo" : "Inactivo",
        lastActive: usuarioActualizado!.ultimo_acceso
          ? new Date(usuarioActualizado!.ultimo_acceso).toLocaleDateString("es-VE")
          : "N/A",
        joined: new Date(usuarioActualizado!.createdAt!).toLocaleDateString("es-VE"),
        plan:
          usuarioActualizado!.suscripcionesDeUsuario && usuarioActualizado!.suscripcionesDeUsuario.length > 0
            ? usuarioActualizado!.suscripcionesDeUsuario[0].titulo
            : "Gratis",
      };
      
      console.log('[UsersController] updateUsuario - usuario actualizado');
      res.json({
        success: true,
        message: "Usuario actualizado exitosamente",
        data: formattedUser
      });
      
    } catch (error) {
      console.error("Error al actualizar usuario:", error);
      res.status(500).json({
        success: false,
        error: "Error al actualizar usuario"
      });
    }
  };
  
  // Eliminar usuario
  static deleteUsuario = async (req: Request, res: Response): Promise<any> => {
    try {
      console.log('[UsersController] deleteUsuario - inicio');
      const { id } = req.params;
      
      // Buscar el usuario
      const usuario = await Usuario.findByPk(id);
      
      if (!usuario) {
        return res.status(404).json({
          success: false,
          error: "Usuario no encontrado"
        });
      }
      
      // Si posee suscripciones activas, las desactivamos y luego eliminamos.
      const suscripcionesActivas = await Suscripcion.findAll({
        where: { usuario_id: id, status: true }
      });

      if (suscripcionesActivas.length > 0) {
        console.log('[UsersController] deleteUsuario - desactivando suscripciones activas');
        await Promise.all(
          suscripcionesActivas.map((s:any) => s.update({ status: false }))
        );
      }

      // Eliminar usuario
      await usuario.destroy();
      console.log('[UsersController] deleteUsuario - eliminado');
      
      res.json({
        success: true,
        message: "Usuario eliminado exitosamente",
        deletedId: id
      });
      
    } catch (error) {
      console.error("Error al eliminar usuario:", error);
      res.status(500).json({
        success: false,
        error: "Error al eliminar usuario"
      });
    }
  };
  
  // Eliminación múltiple de usuarios
  static deleteMultipleUsuarios = async (req: Request, res: Response): Promise<any> => {
    try {
      console.log('[UsersController] deleteMultipleUsuarios - inicio');
      console.log('[UsersController] deleteMultipleUsuarios - ids:', req.body.ids);
      const { ids } = req.body;
      
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({
          success: false,
          error: "Se requiere un array de IDs válido"
        });
      }
      
      // Verificar si alguno de los usuarios tiene suscripciones activas
      const usuariosConSuscripciones: any = await Usuario.findAll({
        where: { id: ids },
        include: [{
          model: Suscripcion,
          as: 'suscripcionesDeUsuario', // ← Usar el alias
          where: { status: true }, // Cambié 'Activo' por true
          required: false
        }]
      });
      
      const usuariosConProblemas = usuariosConSuscripciones.filter(
        (usuario: any) => usuario.suscripcionesDeUsuario && usuario.suscripcionesDeUsuario.length > 0
      );
      
      if (usuariosConProblemas.length > 0) {
        return res.status(400).json({
          success: false,
          error: "Algunos usuarios tienen suscripciones activas y no pueden ser eliminados",
          usuariosConProblemas: usuariosConProblemas.map((u: any) => ({
            id: u.id,
            name: `${u.nombre} ${u.apellido}`,
            suscripciones: u.suscripcionesDeUsuario?.map((s: any) => s.titulo)
          }))
        });
      }
      
      // Eliminar los usuarios
      const resultado = await Usuario.destroy({
        where: { id: ids }
      });
      
      console.log('[UsersController] deleteMultipleUsuarios - eliminados', resultado);
      res.json({
        success: true,
        message: `${resultado} usuario(s) eliminado(s) exitosamente`,
        deletedCount: resultado
      });
      
    } catch (error) {
      console.error("Error al eliminar múltiples usuarios:", error);
      res.status(500).json({
        success: false,
        error: "Error al eliminar usuarios"
      });
    }
  };
  
  // Actualizar estado de usuario (activar/desactivar)
  static updateUsuarioStatus = async (req: Request, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      
      if (typeof status !== 'boolean') {
        return res.status(400).json({
          success: false,
          error: "El campo status debe ser un valor booleano"
        });
      }
      
      const usuario = await Usuario.findByPk(id);
      
      if (!usuario) {
        return res.status(404).json({
          success: false,
          error: "Usuario no encontrado"
        });
      }
      
      await usuario.update({ status });
      
      res.json({
        success: true,
        message: `Usuario ${status ? 'activado' : 'desactivado'} exitosamente`,
        data: {
          id: usuario.id,
          name: `${usuario.nombre} ${usuario.apellido}`,
          status: status ? "Activo" : "Inactivo"
        }
      });
      
    } catch (error) {
      console.error("Error al actualizar estado del usuario:", error);
      res.status(500).json({
        success: false,
        error: "Error al actualizar estado del usuario"
      });
    }
  };

  // Actualizar rol de usuario
  static updateUsuarioRole = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const { tipo_user } = req.body;
      const currentUserId = req.user?.id;

      // Validar rol
      const rolesValidos = ['admin', 'operador', 'cliente'];
      if (!tipo_user || !rolesValidos.includes(tipo_user)) {
        return res.status(400).json({
          success: false,
          error: "Rol inválido. Debe ser: admin, operador o usuario"
        });
      }

      const usuario = await Usuario.findByPk(id);
      
      if (!usuario) {
        return res.status(404).json({
          success: false,
          error: "Usuario no encontrado"
        });
      }

      // Prevenir que un admin se quite su propio rol de admin
      if (currentUserId === usuario.id && usuario.tipo_user === 'admin' && tipo_user !== 'admin') {
        return res.status(400).json({
          success: false,
          error: "No puedes cambiar tu propio rol de administrador"
        });
      }

      await usuario.update({ tipo_user });

      res.json({
        success: true,
        message: `Rol actualizado a ${tipo_user} exitosamente`,
        data: {
          id: usuario.id,
          name: `${usuario.nombre} ${usuario.apellido}`,
          tipo_user: usuario.tipo_user
        }
      });

    } catch (error) {
      console.error("Error al actualizar rol del usuario:", error);
      res.status(500).json({
        success: false,
        error: "Error al actualizar rol del usuario"
      });
    }
  };

  // Eliminar usuario con validación de auto-eliminación
  static deleteUsuarioSafe = async (req: AuthRequest, res: Response): Promise<any> => {
    try {
      const { id } = req.params;
      const currentUserId = req.user?.id;

      // Prevenir auto-eliminación
      if (currentUserId && currentUserId.toString() === id) {
        return res.status(400).json({
          success: false,
          error: "No puedes eliminar tu propia cuenta"
        });
      }

      const usuario = await Usuario.findByPk(id);
      
      if (!usuario) {
        return res.status(404).json({
          success: false,
          error: "Usuario no encontrado"
        });
      }

      // Desactivar suscripciones activas
      await Suscripcion.update(
        { status: false },
        { where: { usuario_id: id, status: true } }
      );

      await usuario.destroy();

      res.json({
        success: true,
        message: "Usuario eliminado exitosamente",
        deletedId: id
      });

    } catch (error) {
      console.error("Error al eliminar usuario:", error);
      res.status(500).json({
        success: false,
        error: "Error al eliminar usuario"
      });
    }
  };
}
