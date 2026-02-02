import { Table, Column, Model, DataType, ForeignKey, BelongsTo } from 'sequelize-typescript';
import { Usuario } from './user.model.js';
import { Suscripcion } from './suscripcion.model.js';

export interface SolicitudCancelacionAttributes {
  id?: number;
  usuario_id: number;
  suscripcion_id: number;
  motivo: string;
  estado: 'pendiente' | 'aprobada' | 'rechazada';
  notas_admin?: string;
  fecha_solicitud?: Date;
  fecha_respuesta?: Date;
  admin_id?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'solicitudes_cancelacion',
  timestamps: true,
})
export class SolicitudCancelacion extends Model<SolicitudCancelacionAttributes> {
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare id: number;

  @ForeignKey(() => Usuario)
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  declare usuario_id: number;

  @ForeignKey(() => Suscripcion)
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  declare suscripcion_id: number;

  @Column({
    type: DataType.TEXT,
    allowNull: false,
  })
  declare motivo: string;

  @Column({
    type: DataType.STRING(20),
    allowNull: false,
    defaultValue: 'pendiente',
    validate: {
      isIn: [['pendiente', 'aprobada', 'rechazada']],
    },
  })
  declare estado: 'pendiente' | 'aprobada' | 'rechazada';

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  declare notas_admin: string;

  @Column({
    type: DataType.DATE,
    allowNull: false,
    defaultValue: DataType.NOW,
  })
  declare fecha_solicitud: Date;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare fecha_respuesta: Date;

  @ForeignKey(() => Usuario)
  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  declare admin_id: number;

  // Relaciones
  @BelongsTo(() => Usuario, 'usuario_id')
  declare usuario: Usuario;

  @BelongsTo(() => Suscripcion, 'suscripcion_id')
  declare suscripcion: Suscripcion;

  @BelongsTo(() => Usuario, 'admin_id')
  declare admin: Usuario;
}
