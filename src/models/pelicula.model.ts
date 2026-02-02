import { Table, Column, Model, DataType } from 'sequelize-typescript';

interface PeliculaAttributes {
  id?: number;
  titulo: string;
  portada: string;
  urlVideo: string;
  urlDescarga?: string;
  categoria_id: number;
  descripcion?: string;
  puntuacion?: number;
  es_premium?: boolean;
  anio?: number;
  duracion?: number;
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'peliculas',
  timestamps: true,
})
export class Pelicula extends Model<PeliculaAttributes> {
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
    allowNull: false,
    validate: {
      notEmpty: true,
    },
  })
  declare urlVideo: string;

  @Column({
    type: DataType.STRING(500),
    allowNull: true,
    comment: 'URL directa para descarga del video (MP4)',
  })
  declare urlDescarga: string;
  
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
    comment: 'Duración en minutos',
  })
  declare duracion: number;
  
  // Declaración de relación
  declare categoria?:any;
}