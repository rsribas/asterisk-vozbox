import { sequelize, sequelizeCdr } from '../config/database';
import { User } from './User';
import { Cdr } from './Cdr';
import { Todo } from './Todo';
import { StorageConfig } from './StorageConfig';
import { Record } from './Record';

/** Associação: um usuário possui vários lembretes (banco da aplicação) */
User.hasMany(Todo, {
  foreignKey: 'userId',
  as: 'todos',
  onDelete: 'CASCADE',
});

Todo.belongsTo(User, {
  foreignKey: 'userId',
  as: 'user',
});

/** Associação: usuário que concluiu a monitoria do registro parcial */
User.hasMany(Record, {
  foreignKey: 'completedByUserId',
  as: 'completedRecords',
  onDelete: 'SET NULL',
});

Record.belongsTo(User, {
  foreignKey: 'completedByUserId',
  as: 'completedByUser',
});

/**
 * Registro central dos models Sequelize.
 * User/Todo/StorageConfig/Record → sequelize (app) | Cdr → sequelizeCdr (remoto)
 */
export const models = {
  User,
  Cdr,
  Todo,
  StorageConfig,
  Record,
};

export { sequelize, sequelizeCdr, User, Cdr, Todo, StorageConfig, Record };
