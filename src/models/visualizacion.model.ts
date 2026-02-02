import { Table, Column, Model, DataType, ForeignKey, BelongsTo } from 'sequelize-typescript';
import { Usuario } from './user.model.js';

export interface VisualizacionAttributes {
  id?: number;
  usuario_id: number;
  contenido_id: number;
  tipo_contenido: 'pelicula' | 'serie' | 'capitulo';
  fecha_visualizacion: Date;
  duracion_vista?: number;  // Segundos vistos
  completada?: boolean;     // Si vio más del 90%
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'visualizaciones',
  timestamps: true,
})
export class Visualizacion extends Model<VisualizacionAttributes> {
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

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    comment: 'ID del contenido (película, serie o capítulo)',
  })
  declare contenido_id: number;

  @Column({
    type: DataType.STRING(20),
    allowNull: false,
    validate: {
      isIn: [['pelicula', 'serie', 'capitulo']],
    },
  })
  declare tipo_contenido: 'pelicula' | 'serie' | 'capitulo';

  @Column({
    type: DataType.DATE,
    allowNull: false,
    defaultValue: DataType.NOW,
  })
  declare fecha_visualizacion: Date;

  @Column({
    type: DataType.INTEGER,
    allowNull: true,
    defaultValue: 0,
    comment: 'Duración vista en segundos',
  })
  declare duracion_vista: number;

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    comment: 'Si el usuario completó el contenido (>90%)',
  })
  declare completada: boolean;

  // Relación con Usuario
  @BelongsTo(() => Usuario)
  declare usuario: Usuario;
}
