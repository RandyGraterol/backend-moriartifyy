// ORDEN CRÍTICO: Primero modelos sin dependencias, luego los dependientes

// 1. Modelos base sin dependencias
export { Categoria } from './categoria.model.js';
export { Usuario } from './user.model.js';
export { Plan } from './plan.model.js';
export { Trailer } from './trailer.model.js';

// 2. Modelos que solo dependen de Categoria
export { Pelicula } from './pelicula.model.js';
export { Serie } from './series.model.js';

// 3. Modelos que dependen de Serie y Categoria
export { Capitulo } from './capitulos.model.js';

// 4. Modelos que dependen de Usuario y Plan (al final)
export { Suscripcion } from './suscripcion.model.js';
export { Configuracion } from './configuracion.model.js';
export { Notificacion } from './notificacion.model.js';

// 5. Nuevos modelos para control de plan
export { Descarga } from './descarga.model.js';
export { Sesion } from './sesion.model.js';
export { Visualizacion } from './visualizacion.model.js';
export { Favorito } from './favorito.model.js';

// 6. Modelo de tickets de soporte
export { Ticket } from './ticket.model.js';

// 7. Modelo de solicitudes de cancelación
export { SolicitudCancelacion } from './solicitudCancelacion.model.js';

// ✅ CAMBIO: Hacer setupRelations async y usar import dinámico
export async function setupRelations() {
  // Importar dinámicamente para evitar referencias circulares
  const { Usuario } = await import('./user.model.js');
  const { Capitulo } = await import('./capitulos.model.js');
  const { Categoria } = await import('./categoria.model.js');
  const { Configuracion } = await import('./configuracion.model.js');
  const { Notificacion } = await import('./notificacion.model.js');
  const { Pelicula } = await import('./pelicula.model.js');
  const { Serie } = await import('./series.model.js');
  const { Suscripcion } = await import('./suscripcion.model.js');
  const { Plan } = await import('./plan.model.js');
  const { Descarga } = await import('./descarga.model.js');
  const { Sesion } = await import('./sesion.model.js');
  const { Visualizacion } = await import('./visualizacion.model.js');
  const { Favorito } = await import('./favorito.model.js');
  const { Ticket } = await import('./ticket.model.js');
  const { SolicitudCancelacion } = await import('./solicitudCancelacion.model.js');

  // 1. RELACIÓN: Categoría -> Películas (Uno-a-Muchos)
  Categoria.hasMany(Pelicula, {
    foreignKey: 'categoria_id',
    as: 'peliculasDeCategoria',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  Pelicula.belongsTo(Categoria, {
    foreignKey: 'categoria_id',
    as: 'categoriaDePelicula',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  // 2. RELACIÓN: Categoría -> Series (Uno-a-Muchos)
  Categoria.hasMany(Serie, {
    foreignKey: 'categoria_id',
    as: 'seriesDeCategoria',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  Serie.belongsTo(Categoria, {
    foreignKey: 'categoria_id',
    as: 'categoriaDeSerie',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  // 3. RELACIÓN: Serie -> Capítulos (Uno-a-Muchos)
  Serie.hasMany(Capitulo, {
    foreignKey: 'serie_id',
    as: 'capitulosDeSerie',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  Capitulo.belongsTo(Serie, {
    foreignKey: 'serie_id',
    as: 'serieDeCapitulo',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  // 4. RELACIÓN: Categoría -> Capítulos (Uno-a-Muchos)
  Categoria.hasMany(Capitulo, {
    foreignKey: 'categoria_id',
    as: 'capitulosDeCategoria',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  Capitulo.belongsTo(Categoria, {
    foreignKey: 'categoria_id',
    as: 'categoriaDeCapitulo',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  // 5. RELACIÓN: Usuario -> Suscripciones (Uno-a-Muchos)
  Usuario.hasMany(Suscripcion, {
    foreignKey: 'usuario_id',
    as: 'suscripcionesDeUsuario',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  Suscripcion.belongsTo(Usuario, {
    foreignKey: 'usuario_id',
    as: 'usuarioDeSuscripcion',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  // 6. RELACIÓN: Usuario -> Configuraciones (Uno-a-Muchos)
  Usuario.hasMany(Configuracion, {
    foreignKey: 'usuario_id',
    as: 'configuracionesDeUsuario',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  Configuracion.belongsTo(Usuario, {
    foreignKey: 'usuario_id',
    as: 'usuarioDeConfiguracion',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  // 7. RELACIÓN: Usuario -> Notificaciones (Uno-a-Muchos)
  Usuario.hasMany(Notificacion, {
    foreignKey: 'usuario_id',
    as: 'notificacionesDeUsuario',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  Notificacion.belongsTo(Usuario, {
    foreignKey: 'usuario_id',
    as: 'usuarioDeNotificacion',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  // 8. RELACIÓN: Plan -> Suscripciones (Uno-a-Muchos)
  Plan.hasMany(Suscripcion, {
    foreignKey: 'plan_id',
    as: 'suscripcionesDePlan',
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE'
  });

  Suscripcion.belongsTo(Plan, {
    foreignKey: 'plan_id',
    as: 'planDeSuscripcion',
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE'
  });

  // Las relaciones de Descarga y Sesion se manejan sin asociaciones explícitas
  // ya que usamos queries directas con usuario_id

  // 9. RELACIÓN: Usuario -> Visualizaciones (Uno-a-Muchos)
  Usuario.hasMany(Visualizacion, {
    foreignKey: 'usuario_id',
    as: 'visualizacionesDeUsuario',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  Visualizacion.belongsTo(Usuario, {
    foreignKey: 'usuario_id',
    as: 'usuarioDeVisualizacion',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  // 10. RELACIÓN: Usuario -> Favoritos (Uno-a-Muchos)
  Usuario.hasMany(Favorito, {
    foreignKey: 'usuario_id',
    as: 'favoritosDeUsuario',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  Favorito.belongsTo(Usuario, {
    foreignKey: 'usuario_id',
    as: 'usuarioDeFavorito',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  // 11. RELACIÓN: Usuario -> Tickets (Uno-a-Muchos)
  Usuario.hasMany(Ticket, {
    foreignKey: 'usuario_id',
    as: 'ticketsDeUsuario',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  Ticket.belongsTo(Usuario, {
    foreignKey: 'usuario_id',
    as: 'usuarioDeTicket',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  // 12. RELACIÓN: Usuario (Operador) -> Tickets asignados
  Usuario.hasMany(Ticket, {
    foreignKey: 'operador_id',
    as: 'ticketsAsignados',
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE'
  });

  Ticket.belongsTo(Usuario, {
    foreignKey: 'operador_id',
    as: 'operadorDeTicket',
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE'
  });

  // 13. RELACIÓN: Usuario -> Solicitudes de Cancelación (Uno-a-Muchos)
  Usuario.hasMany(SolicitudCancelacion, {
    foreignKey: 'usuario_id',
    as: 'solicitudesCancelacionDeUsuario',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  SolicitudCancelacion.belongsTo(Usuario, {
    foreignKey: 'usuario_id',
    as: 'usuarioDeSolicitud',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  // 14. RELACIÓN: Suscripción -> Solicitudes de Cancelación (Uno-a-Muchos)
  Suscripcion.hasMany(SolicitudCancelacion, {
    foreignKey: 'suscripcion_id',
    as: 'solicitudesCancelacionDeSuscripcion',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  SolicitudCancelacion.belongsTo(Suscripcion, {
    foreignKey: 'suscripcion_id',
    as: 'suscripcionDeSolicitud',
    onDelete: 'CASCADE',
    onUpdate: 'CASCADE'
  });

  // 15. RELACIÓN: Usuario (Admin) -> Solicitudes de Cancelación procesadas
  Usuario.hasMany(SolicitudCancelacion, {
    foreignKey: 'admin_id',
    as: 'solicitudesProcesadas',
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE'
  });

  SolicitudCancelacion.belongsTo(Usuario, {
    foreignKey: 'admin_id',
    as: 'adminDeSolicitud',
    onDelete: 'SET NULL',
    onUpdate: 'CASCADE'
  });
}