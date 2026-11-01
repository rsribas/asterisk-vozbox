import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelizeCdr } from '../config/database';
import { env } from '../config/env';

/**
 * CDR remoto do Asterisk (somente leitura).
 * Conecta via sequelizeCdr — não usa o banco da aplicação.
 */
export class Cdr extends Model<InferAttributes<Cdr>, InferCreationAttributes<Cdr>> {
  declare calldate: Date;
  declare clid: CreationOptional<string>;
  declare src: CreationOptional<string>;
  declare dst: CreationOptional<string>;
  declare dcontext: CreationOptional<string>;
  declare channel: CreationOptional<string>;
  declare dstchannel: CreationOptional<string>;
  declare lastapp: CreationOptional<string>;
  declare lastdata: CreationOptional<string>;
  declare duration: CreationOptional<number>;
  declare billsec: CreationOptional<number>;
  declare disposition: CreationOptional<string>;
  declare uniqueid: CreationOptional<string>;
  declare accountcode: CreationOptional<string>;
  declare userfield: CreationOptional<string>;
}

Cdr.init(
  {
    calldate: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    clid: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: '',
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
    dcontext: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: '',
    },
    channel: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: '',
    },
    dstchannel: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: '',
    },
    lastapp: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: '',
    },
    lastdata: {
      type: DataTypes.STRING(80),
      allowNull: false,
      defaultValue: '',
    },
    duration: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    billsec: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    disposition: {
      type: DataTypes.STRING(45),
      allowNull: false,
      defaultValue: '',
    },
    // Usado como PK lógica para o Sequelize (tabela Asterisk clássica não tem id)
    uniqueid: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: '',
      primaryKey: true,
    },
    accountcode: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: '',
    },
    userfield: {
      type: DataTypes.STRING(255),
      allowNull: false,
      defaultValue: '',
    },
  },
  {
    sequelize: sequelizeCdr,
    tableName: env.cdrDb.table,
    modelName: 'Cdr',
    timestamps: false,
  }
);
