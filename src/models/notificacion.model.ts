/**
 * Notificacion Model
 * Sistema de notificaciones para usuarios
 */

import { Table, Column, Model, DataType } from 'sequelize-typescript';

export interface NotificacionAttributes {
  id?: number;
  usuario_id: number | null; // null = para todos los usuarios
  tipo: 'nuevo_contenido' | 'sistema' | 'promocion' | 'suscripcion';
  titulo: string;
  mensaje: string;
  contenido_id?: number;
  contenido_tipo?: 'pelicula' | 'serie';
  imagen?: string;
  leida: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'notificaciones',
  timestamps: true,
})
export class Notificacion extends Model<NotificacionAttributes> {
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare id: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: true, // null significa para todos los usuarios
  })
  declare usuario_id: number | null;

  @Column({
    type: DataType.STRING(20),
    allowNull: false,
    defaultValue: 'sistema',
    validate: {
      isIn: [['nuevo_contenido', 'sistema', 'promocion', 'suscripcion']],
    },
  })
  declare tipo: 'nuevo_contenido' | 'sistema' | 'promocion' | 'suscripcion';

  @Column({
    type: DataType.STRING(200),
    allowNull: false,
  })
  declare titulo: string;

  @Column({
    type: DataType.TEXT,
    allowNull: false,
  })
  declare mensaje: string;

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  declare contenido_id: number;

  @Column({
    type: DataType.STRING(20),
    allowNull: true,
    validate: {
      isIn: [['pelicula', 'serie']],
    },
  })
  declare contenido_tipo: 'pelicula' | 'serie';

  @Column({
    type: DataType.STRING(500),
    allowNull: true,
  })
  declare imagen: string;

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  })
  declare leida: boolean;

  // Relación virtual
  declare usuario?: any;
}
