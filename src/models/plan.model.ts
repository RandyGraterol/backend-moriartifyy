import { Table, Column, Model, DataType } from 'sequelize-typescript';

export interface PlanAttributes {
  id?: number;
  nombre: string;
  descripcion?: string;
  precio: number;
  duracion_dias: number;
  beneficios?: string;
  contenido_premium: boolean;
  max_descargas: number;
  max_dispositivos: number;
  max_visualizaciones: number; // Límite mensual de reproducciones (0 = ilimitado)
  calidad_max: 'SD' | 'HD' | 'FHD' | '4K';
  nivel: number; // 0=Gratis, 1=Básico, 2=Estándar, 3=Premium
  status?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'planes',
  timestamps: true,
})
export class Plan extends Model<PlanAttributes> {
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
    type: DataType.TEXT,
    allowNull: true,
  })
  declare descripcion: string;

  @Column({
    type: DataType.DECIMAL(10, 2),
    allowNull: false,
    validate: {
      min: 0,
    },
  })
  declare precio: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 30,
    validate: {
      min: 1,
    },
  })
  declare duracion_dias: number;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
    defaultValue: '[]',
    get() {
      const rawValue = this.getDataValue('beneficios');
      try {
        return rawValue ? JSON.parse(rawValue) : [];
      } catch {
        return [];
      }
    },
    set(value: string[]) {
      this.setDataValue('beneficios', JSON.stringify(value || []));
    },
  })
  declare beneficios: string[];

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  })
  declare contenido_premium: boolean;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
    },
  })
  declare max_descargas: number;

  @Column({
    type: DataType.STRING(10),
    allowNull: false,
    defaultValue: 'HD',
    validate: {
      isIn: [['SD', 'HD', 'FHD', '4K']],
    },
  })
  declare calidad_max: 'SD' | 'HD' | 'FHD' | '4K';

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 1,
    validate: {
      min: 1,
      max: 10,
    },
  })
  declare max_dispositivos: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
    comment: 'Límite mensual de visualizaciones (0 = ilimitado)',
    validate: {
      min: 0,
    },
  })
  declare max_visualizaciones: number;

  @Column({
    type: DataType.INTEGER,
    allowNull: false,
    defaultValue: 0,
    validate: {
      min: 0,
      max: 3,
    },
  })
  declare nivel: number;

  @Column({
    type: DataType.BOOLEAN,
    allowNull: false,
    defaultValue: true,
  })
  declare status: boolean;

  // Declaración de relaciones
  declare suscripciones?: any[];
}
