import { Table, Column, Model, DataType } from 'sequelize-typescript';

interface ConfiguracionAttributes {
  id?: number;
  usuario_id: number;
  descripcion: string;
  valor1?: string;
  valor2?: string;
  valor3?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'configuraciones',
  timestamps: true,
})
export class Configuracion extends Model<ConfiguracionAttributes> {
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
    type: DataType.TEXT,
    allowNull: false,
    validate: {
      notEmpty: true,
    },
  })
  declare descripcion: string;
  
  @Column({
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare valor1: string;
  
  @Column({
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare valor2: string;
  
  @Column({
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare valor3: string;
  
  // Declaración de relación
  declare usuario?: any;
}