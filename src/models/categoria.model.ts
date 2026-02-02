import { Table, Column, Model, DataType } from 'sequelize-typescript';

interface CategoriaAttributes {
  id?: number;
  nombre: string;
  status?: boolean;
  descripcion?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'categorias',
  timestamps: true,
})
export class Categoria extends Model<CategoriaAttributes> {
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare id: number;
  
  @Column({
    type: DataType.STRING(100),
    allowNull: false,
    unique: true,
    validate: {
      notEmpty: true,
    },
  })
  declare nombre: string;
  
  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  })
  declare status: boolean;
  
  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  declare descripcion: string;
  
  // Declaraciones de relaciones (sin decoradores)
  declare peliculas?: any[];
  declare series?: any[];
  declare capitulos?: any[];
}