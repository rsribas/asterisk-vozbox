import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../config/database';

/**
 * Códigos de facilidade PABX conhecidos.
 * 1=entrada (ponto), 2=saida (ponto) — novos códigos entram aqui sem migrar schema.
 */
export type FacilidadeCode = 1 | 2;

/**
 * Evento de facilidade recebido via API pelo integrador Asterisk AGI.
 */
export class Facilidade extends Model<
  InferAttributes<Facilidade>,
  InferCreationAttributes<Facilidade>
> {
  declare id: CreationOptional<number>;
  declare extension: string;
  declare code: FacilidadeCode;
  declare uniqueid: CreationOptional<string | null>;
  declare createdAt: CreationOptional<Date>;
}

Facilidade.init(
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    extension: {
      type: DataTypes.STRING(32),
      allowNull: false,
    },
    code: {
      type: DataTypes.TINYINT.UNSIGNED,
      allowNull: false,
    },
    uniqueid: {
      type: DataTypes.STRING(64),
      allowNull: true,
      defaultValue: null,
    },
    createdAt: {
      type: DataTypes.DATE,
      field: 'created_at',
    },
  },
  {
    sequelize,
    tableName: 'facilidades',
    timestamps: true,
    updatedAt: false,
    createdAt: 'created_at',
  }
);
