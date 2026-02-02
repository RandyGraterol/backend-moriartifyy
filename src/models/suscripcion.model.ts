import { Table, Column, Model, DataType } from 'sequelize-typescript';

export interface SuscripcionAttributes {
  id?: number;
  titulo: string;
  status?: boolean;
  usuario_id: number;
  plan_id?: number;
  fecha_inicio?: Date;
  fecha_fin?: Date;
  // Campos de pago
  metodo_pago?: string;
  comprobante?: string;
  monto?: number;
  referencia_pago?: string;
  estado_pago?: 'pendiente' | 'aprobado' | 'rechazado';
  notas_admin?: string;
  fecha_pago?: Date;
  // Campos específicos de Binance Pay
  binance_order_id?: string;
  binance_transaction_id?: string;
  binance_payment_url?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'suscripciones',
  timestamps: true,
})
export class Suscripcion extends Model<SuscripcionAttributes> {
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare id: number;
  
  @Column({
    type: DataType.STRING(100),
    allowNull: false,
    validate: {
      notEmpty: true,
    },
  })
  declare titulo: string;
  
  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false, // Cambiado a false - se activa cuando se aprueba el pago
  })
  declare status: boolean;
  
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  declare usuario_id: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  declare plan_id: number;
  
  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare fecha_inicio: Date;
  
  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare fecha_fin: Date;

  // ============ CAMPOS DE PAGO ============
  
  @Column({
    type: DataType.STRING(50),
    allowNull: true,
    validate: {
      isIn: [['binance']],
    },
  })
  declare metodo_pago: string;

  @Column({
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare comprobante: string;

  @Column({
    type: DataType.DECIMAL(10, 2),
    allowNull: true,
  })
  declare monto: number;

  @Column({
    type: DataType.STRING(100),
    allowNull: true,
  })
  declare referencia_pago: string;

  @Column({
    type: DataType.STRING(20),
    allowNull: false,
    defaultValue: 'pendiente',
    validate: {
      isIn: [['pendiente', 'aprobado', 'rechazado']],
    },
  })
  declare estado_pago: 'pendiente' | 'aprobado' | 'rechazado';

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  declare notas_admin: string;

  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  declare fecha_pago: Date;

  // ============ CAMPOS ESPECÍFICOS DE BINANCE PAY ============
  
  @Column({
    type: DataType.STRING(100),
    allowNull: true,
  })
  declare binance_order_id: string;

  @Column({
    type: DataType.STRING(100),
    allowNull: true,
  })
  declare binance_transaction_id: string;

  @Column({
    type: DataType.STRING(500),
    allowNull: true,
  })
  declare binance_payment_url: string;
  
  // Declaración de relaciones
  declare usuario?: any;
  declare plan?: any;
}
