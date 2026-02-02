import { Table, Column, Model, DataType } from 'sequelize-typescript';

/**
 * Interface para los atributos del modelo Trailer
 * 
 * Los trailers son entidades independientes que contienen toda la información
 * necesaria para mostrar trailers de YouTube en el hero header del landing page.
 * No tienen relaciones con otras tablas.
 */
interface TrailerAttributes {
  id?: number;
  titulo: string;
  descripcion?: string;
  portada: string;
  trailer_url: string;
  categoria?: string;
  anio?: number;
  duracion?: string;
  puntuacion?: number;
  is_featured?: boolean;
  featured_order: number;
  createdAt?: Date;
  updatedAt?: Date;
}

/**
 * Modelo Trailer
 * 
 * Representa un trailer de YouTube que se muestra en el hero header.
 * Cada trailer es completamente independiente y contiene toda su información.
 * 
 * Campos principales:
 * - titulo: Título del contenido
 * - descripcion: Descripción del contenido
 * - portada: URL de la imagen de portada
 * - trailer_url: URL del trailer de YouTube
 * - categoria: Categoría o género del contenido
 * - anio: Año del contenido
 * - duracion: Duración del contenido (ej: "2h 30m", "1 temporada")
 * - puntuacion: Puntuación del contenido (0-5)
 * - is_featured: Si está activo en el hero header
 * - featured_order: Orden en el carrusel (1-10)
 */
@Table({
  tableName: 'trailers',
  timestamps: true,
})
export class Trailer extends Model<TrailerAttributes> {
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
      notEmpty: {
        msg: 'El título no puede estar vacío'
      },
    },
  })
  declare titulo: string;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  declare descripcion: string;

  @Column({
    type: DataType.STRING(255),
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'La portada no puede estar vacía'
      },
    },
  })
  declare portada: string;

  @Column({
    type: DataType.STRING(500),
    allowNull: false,
    validate: {
      notEmpty: {
        msg: 'La URL del trailer no puede estar vacía'
      },
    },
  })
  declare trailer_url: string;

  @Column({
    type: DataType.STRING(100),
    allowNull: true,
  })
  declare categoria: string;

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
    validate: {
      min: {
        args: [1900],
        msg: 'El año debe ser mayor o igual a 1900'
      },
      max: {
        args: [2100],
        msg: 'El año debe ser menor o igual a 2100'
      },
    },
  })
  declare anio: number;

  @Column({
    type: DataType.STRING(50),
    allowNull: true,
  })
  declare duracion: string;

  @Column({
    type: DataType.FLOAT,
    allowNull: true,
    validate: {
      min: {
        args: [0],
        msg: 'La puntuación debe ser mayor o igual a 0'
      },
      max: {
        args: [5],
        msg: 'La puntuación debe ser menor o igual a 5'
      },
    },
  })
  declare puntuacion: number;

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  })
  declare is_featured: boolean;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    validate: {
      min: {
        args: [0],
        msg: 'El orden debe ser mayor o igual a 0'
      },
      max: {
        args: [10],
        msg: 'El orden debe ser menor o igual a 10'
      },
    },
  })
  declare featured_order: number;
}
