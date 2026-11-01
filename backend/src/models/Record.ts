import {
  CreationOptional,
  DataTypes,
  ForeignKey,
  InferAttributes,
  InferCreationAttributes,
  Model,
  NonAttribute,
} from 'sequelize';
import { sequelize } from '../config/database';
import type { User } from './User';

/** Status do registro: 1 = pendente, 0 = concluído */
export type RecordStatus = 0 | 1;

/**
 * Tipos de tratamento (parcial).
 * 1=cemig, 3=pix, 4=adm, 5=cartao credito, 6=boleto, 7=copasa, 8=ficha nova
 */
export type RecordType = 1 | 3 | 4 | 5 | 6 | 7 | 8;

/**
 * Registro recebido via API pelo integrador Asterisk AGI.
 */
export class Record extends Model<InferAttributes<Record>, InferCreationAttributes<Record>> {
  declare id: CreationOptional<number>;
  declare src: string;
  declare dst: string;
  declare status: CreationOptional<RecordStatus>;
  declare type: RecordType;
  declare userfield: string;
  declare completedByUserId: CreationOptional<number | null>;
  declare createdAt: CreationOptional<Date>;

  declare completedByUser?: NonAttribute<User>;
}

Record.init(
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    src: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: '',
    },
    dst: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: '',
    },
    status: {
      type: DataTypes.TINYINT.UNSIGNED,
      allowNull: false,
      defaultValue: 1,
    },
    type: {
      type: DataTypes.TINYINT.UNSIGNED,
      allowNull: false,
    },
    userfield: {
      type: DataTypes.STRING(255),
      allowNull: false,
      defaultValue: '',
    },
    completedByUserId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
      field: 'completed_by_user_id',
    },
    createdAt: {
      type: DataTypes.DATE,
      field: 'created_at',
    },
  },
  {
    sequelize,
    tableName: 'records',
    modelName: 'Record',
    updatedAt: false,
  }
);

// Tipagem auxiliar para FK (evita import circular em runtime)
export type RecordCompletedBy = ForeignKey<User['id']>;
