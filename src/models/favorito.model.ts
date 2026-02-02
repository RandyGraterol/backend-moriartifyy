import { Table, Column, Model, DataType, Index } from 'sequelize-typescript';

export interface FavoritoAttributes {
  id?: number;
  usuario_id: number;
  contenido_id: number;
  tipo_contenido: 'pelicula' | 'serie';
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'favoritos',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['usuario_id', 'contenido_id', 'tipo_contenido'],
      name: 'favoritos_unique_constraint'
    }
  ]
})
export class Favorito extends Model<FavoritoAttributes> {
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
    type: DataType.INTEGER,
    allowNull: false,
  })
  declare contenido_id: number;

  @Column({
    type: DataType.STRING(20),
    allowNull: false,
    validate: {
      isIn: [['pelicula', 'serie']],
    },
  })
  declare tipo_contenido: 'pelicula' | 'serie';

  // Relaciones
  declare usuario?: any;
  declare contenido?: any;
}
