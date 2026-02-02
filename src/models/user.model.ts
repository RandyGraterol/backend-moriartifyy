import { Table, Column, Model, DataType, HasMany, AllowNull } from 'sequelize-typescript';

export interface UsuarioAttributes {
  id?: number;
  perfil?: string;
  nombre: string;
  apellido: string;
  password: string;
  cedula: string;
  correo: string;
  telefono?: string;
  tipo_user?: string;
  status?: boolean;
  ultimo_acceso?: Date | string | null;
  two_factor_secret?: string | null;
  two_factor_enabled?: boolean;
  two_factor_backup_codes?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

@Table({
  tableName: 'usuarios',
  timestamps: true,
})
export class Usuario extends Model<UsuarioAttributes> {
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  declare id: number;
  
  @Column({
    type: DataType.STRING,
    allowNull: true,
    defaultValue: 'imagen-por-defecto'
  })
  declare perfil: string;
  
  @Column({
    type: DataType.STRING(100),
    allowNull: false,
    validate: {
      notEmpty: true,
    },
  })
  declare nombre: string;
  
  @Column({
    type: DataType.STRING(100),
    allowNull: false,
    validate: {
      notEmpty: true,
    },
  })
  declare apellido: string;
  
  @Column({
    type: DataType.STRING,
    allowNull: false,
    validate: {
      notEmpty: true,
      len: [6, 255],
    },
  })
  declare password: string;
  
  @Column({
    type: DataType.STRING(20),
    allowNull: false,
    unique: true,
    validate: {
      notEmpty: true,
    },
  })
  declare cedula: string;
  
  @Column({
    type: DataType.STRING(100),
    allowNull: false,
    unique: true,
    validate: {
      isEmail: true,
      notEmpty: true,
    },
  })
  declare correo: string;
  
  @Column({
    type: DataType.STRING(20),
    allowNull: true,
  })
  declare telefono: string;
  
  @Column({
    type: DataType.STRING(20),
    allowNull: true,
    defaultValue: 'cliente',
    validate: {
      notEmpty: true,
      isIn: [['admin', 'cliente', 'operador']],
    },
  })
  declare tipo_user: string;
  
  @Column({
    type: DataType.BOOLEAN,
    allowNull: true,
    defaultValue: true,
  })
  declare status: boolean;
  
  @Column({
    type: DataType.DATE,
    allowNull: true,
    defaultValue: DataType.NOW,
  })
  declare ultimo_acceso: Date;

  @Column({
    type: DataType.STRING,
    allowNull: true,
    defaultValue: null,
  })
  declare two_factor_secret: string | null;

  @Column({
    type: DataType.BOOLEAN,
    allowNull: true,
    defaultValue: false,
  })
  declare two_factor_enabled: boolean;

  @Column({
    type: DataType.TEXT,
    allowNull: true,
    defaultValue: null,
  })
  declare two_factor_backup_codes: string | null;
  
  declare peliculas?: any[];
  declare series?: any[];
  declare capitulos?: any[];
}