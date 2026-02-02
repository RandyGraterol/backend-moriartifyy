import { Table, Column, Model, DataType } from 'sequelize-typescript';

export interface DescargaAttributes {
  id?: number;
  usuario_id: number;
  contenido_id: number;
  tipo_contenido: 'pelicula' | 'capitulo';
  fecha_descarga?: Date;
  mes_descarga?: string; // Formato: YYYY-MM para control mensual
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'descargas',
  timestamps: true,
})
export class Descarga extends Model<DescargaAttributes> {
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare id: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    field: 'usuario_id'
  })
  declare usuario_id: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  declare contenido_id: number;

  @Column({
    type: DataType.STRING(20),
    allowNull: false,
    validate: {
      isIn: [['pelicula', 'capitulo']],
    },
  })
  declare tipo_contenido: 'pelicula' | 'capitulo';

  @Column({
    type: DataType.DATE,
    allowNull: false,
    defaultValue: DataType.NOW,
  })
  declare fecha_descarga: Date;

  @Column({
    type: DataType.STRING(7),
    allowNull: false,
  })
  declare mes_descarga: string;

  // Relaciones
  declare usuario?: any;
  declare pelicula?: any;
  declare capitulo?: any;
}
