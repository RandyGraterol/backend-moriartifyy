import { Table, Column, Model, DataType } from 'sequelize-typescript';

export interface SesionAttributes {
  id?: number;
  usuario_id: number;
  token: string;
  device_id?: string;
  dispositivo?: string;
  device_type?: 'web' | 'mobile' | 'tv' | 'desktop';
  ip?: string;
  user_agent?: string;
  activa?: boolean;
  ultimo_acceso?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'sesiones',
  timestamps: true,
})
export class Sesion extends Model<SesionAttributes> {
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
    type: DataType.STRING(500),
    allowNull: false,
  })
  declare token: string;

  @Column({
    type: DataType.STRING(100),
    allowNull: true,
    comment: 'Identificador único del dispositivo',
  })
  declare device_id: string;

  @Column({
    type: DataType.STRING(100),
    allowNull: true,
  })
  declare dispositivo: string;

  @Column({
    type: DataType.STRING(20),
    allowNull: true,
    defaultValue: 'web',
    validate: {
      isIn: [['web', 'mobile', 'tv', 'desktop']],
    },
  })
  declare device_type: 'web' | 'mobile' | 'tv' | 'desktop';

  @Column({
    type: DataType.STRING(50),
    allowNull: true,
  })
  declare ip: string;

  @Column({
    type: DataType.STRING(500),
    allowNull: true,
  })
  declare user_agent: string;

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  })
  declare activa: boolean;

  @Column({
    type: DataType.DATE,
    allowNull: false,
    defaultValue: DataType.NOW,
  })
  declare ultimo_acceso: Date;

  // Relaciones
  declare usuario?: any;
}
