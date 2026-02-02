import { Table, Column, Model, DataType } from 'sequelize-typescript';

interface SerieAttributes {
  id?: number;
  titulo: string;
  portada: string;
  urlVideo?: string;
  categoria_id: number;
  descripcion?: string;
  puntuacion?: number;
  es_premium?: boolean;
  anio?: number;
  temporadas?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'series',
  timestamps: true,
})
export class Serie extends Model<SerieAttributes> {
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare id: number;
  
  @Column({
    type: DataType.STRING(200),
    allowNull: false,
    validate: {
      notEmpty: true,
    },
  })
  declare titulo: string;
  
  @Column({
    type: DataType.STRING(255),
    allowNull: false,
    validate: {
      notEmpty: true,
    },
  })
  declare portada: string;
  
  @Column({
    type: DataType.STRING(255),
    allowNull: true,
  })
  declare urlVideo: string;
  
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  declare categoria_id: number;
  
  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  declare descripcion: string;
  
  @Column({
    type: DataType.FLOAT,
    allowNull: true,
    defaultValue: 0,
    validate: {
      min: 0,
      max: 5,
    },
  })
  declare puntuacion: number;

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  })
  declare es_premium: boolean;

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  declare anio: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
    defaultValue: 1,
  })
  declare temporadas: number;
  
  // Declaraciones de relaciones
  declare categoria?: any;
  declare capitulos?: any[];
}