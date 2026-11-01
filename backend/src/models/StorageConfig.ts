import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
} from 'sequelize';
import { sequelize } from '../config/database';

/**
 * Configuração de bucket S3 (gravações) no banco da aplicação.
 */
export class StorageConfig extends Model<
  InferAttributes<StorageConfig>,
  InferCreationAttributes<StorageConfig>
> {
  declare id: CreationOptional<number>;
  declare name: CreationOptional<string>;
  declare bucket: string;
  declare region: CreationOptional<string>;
  declare accessKeyId: string;
  declare secretAccessKey: string;
  declare endpoint: CreationOptional<string | null>;
  declare forcePathStyle: CreationOptional<boolean>;
  declare prefix: CreationOptional<string>;
  declare isActive: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

StorageConfig.init(
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(120),
      allowNull: false,
      defaultValue: 'Gravações S3',
    },
    bucket: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    region: {
      type: DataTypes.STRING(64),
      allowNull: false,
      defaultValue: 'us-east-1',
    },
    accessKeyId: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'access_key_id',
    },
    secretAccessKey: {
      type: DataTypes.STRING(512),
      allowNull: false,
      field: 'secret_access_key',
    },
    endpoint: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    forcePathStyle: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: 'force_path_style',
    },
    prefix: {
      type: DataTypes.STRING(255),
      allowNull: false,
      defaultValue: '',
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: 'is_active',
    },
    createdAt: {
      type: DataTypes.DATE,
      field: 'created_at',
    },
    updatedAt: {
      type: DataTypes.DATE,
      field: 'updated_at',
    },
  },
  {
    sequelize,
    tableName: 'storage_configs',
    modelName: 'StorageConfig',
  }
);
