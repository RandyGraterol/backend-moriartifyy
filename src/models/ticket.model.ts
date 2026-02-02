/**
 * Ticket Model
 * Sistema de tickets de soporte para operadores
 */

import { Table, Column, Model, DataType } from 'sequelize-typescript';

export interface TicketAttributes {
  id?: number;
  usuario_id: number;
  asunto: string;
  mensaje: string;
  categoria: 'tecnico' | 'facturacion' | 'contenido' | 'cuenta' | 'otro';
  prioridad: 'baja' | 'media' | 'alta' | 'critica';
  estado: 'abierto' | 'en_progreso' | 'resuelto' | 'cerrado';
  operador_id?: number;
  respuesta?: string;
  fecha_respuesta?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'tickets',
  timestamps: true,
})
export class Ticket extends Model<TicketAttributes> {
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare id: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  declare usuario_id: number;

  @Column({
    type: DataType.STRING(200),
    allowNull: false,
  })
  declare asunto: string;

  @Column({
    type: DataType.TEXT,
    allowNull: false,
  })
  declare mensaje: string;

  @Column({
    type: DataType.STRING(20),
    allowNull: false,
    defaultValue: 'otro',
    validate: {
      isIn: [['tecnico', 'facturacion', 'contenido', 'cuenta', 'otro']],
    },
  })
  declare categoria: 'tecnico' | 'facturacion' | 'contenido' | 'cuenta' | 'otro';

  @Column({
    type: DataType.STRING(20),
    allowNull: false,
    defaultValue: 'media',
    validate: {
      isIn: [['baja', 'media', 'alta', 'critica']],
    },
  })
  declare prioridad: 'baja' | 'media' | 'alta' | 'critica';

  @Column({
    type: DataType.STRING(20),
    allowNull: false,
    defaultValue: 'abierto',
    validate: {
      isIn: [['abierto', 'en_progreso', 'resuelto', 'cerrado']],
    },
  })
  declare estado: 'abierto' | 'en_progreso' | 'resuelto' | 'cerrado';

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  declare operador_id: number;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  declare respuesta: string;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare fecha_respuesta: Date;

  // Relaciones virtuales
  declare usuario?: any;
  declare operador?: any;
}
