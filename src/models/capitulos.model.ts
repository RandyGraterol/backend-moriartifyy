import { Table, Column, Model, DataType } from 'sequelize-typescript';

interface CapituloAttributes {
  id?: number;
  titulo: string;
  portada?: string;
  urlVideo: string;
  urlDescarga?: string;
  categoria_id: number;
  descripcion?: string;
  puntuacion?: number;
  serie_id: number;
  numero: number;
  temporada?: number;
  duracion?: number;
  es_premium?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'capitulos',
  timestamps: true,
})
export class Capitulo extends Model<CapituloAttributes> {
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
    allowNull: true,
    defaultValue: 'placeholder.svg',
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
    type: DataType.INTEGER,
    allowNull: false,
  })
  declare serie_id: number;
  
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  declare numero: number;
  
  @Column({
    type: DataType.INTEGER,
    allowNull: true,
    defaultValue: 1,
  })
  declare temporada: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
    comment: 'Duración en minutos',
  })
  declare duracion: number;

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    comment: 'Si es true, requiere suscripción premium para ver este capítulo',
  })
  declare es_premium: boolean;
  
  // Declaraciones de relaciones (sin decoradores)
  declare categoria?: any;
  declare serie?: any;
}