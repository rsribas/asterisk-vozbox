import { sequelize, sequelizeCdr } from '../config/database';
import { User } from './User';
import { Cdr } from './Cdr';
import { Todo } from './Todo';
import { StorageConfig } from './StorageConfig';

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

/**
 * Registro central dos models Sequelize.
 * User/Todo/StorageConfig → sequelize (app) | Cdr → sequelizeCdr (remoto)
 */
export const models = {
  User,
  Cdr,
  Todo,
  StorageConfig,
};

export { sequelize, sequelizeCdr, User, Cdr, Todo, StorageConfig };
