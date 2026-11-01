import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { User, UserRole } from '../models/User';

const BCRYPT_ROUNDS = 10;

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
  isActive?: boolean;
}

export interface UpdateUserInput {
  name?: string;
  email?: string;
  password?: string;
  role?: UserRole;
  isActive?: boolean;
}

function httpError(message: string, status: number): Error {
  return Object.assign(new Error(message), { status });
}

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/** Lista todos os usuários (admin). */
export async function listUsers(): Promise<PublicUser[]> {
  const users = await User.findAll({
    order: [
      ['role', 'ASC'],
      ['name', 'ASC'],
    ],
  });
  return users.map(toPublicUser);
}

/** Cria usuário (admin). */
export async function createUser(input: CreateUserInput): Promise<PublicUser> {
  const name = input.name?.trim() ?? '';
  const email = input.email?.trim().toLowerCase() ?? '';
  const password = input.password ?? '';
  const role: UserRole = input.role === 'admin' ? 'admin' : 'operador';

  if (!name || !email || !password) {
    throw httpError('Nome, e-mail e senha são obrigatórios', 400);
  }

  if (password.length < 6) {
    throw httpError('A senha deve ter no mínimo 6 caracteres', 400);
  }

  const existing = await User.findOne({ where: { email } });
  if (existing) {
    throw httpError('E-mail já cadastrado', 409);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    isActive: input.isActive !== false,
  });

  return toPublicUser(user);
}

/** Atualiza usuário (admin). */
export async function updateUser(
  actorId: number,
  userId: number,
  input: UpdateUserInput
): Promise<PublicUser> {
  const user = await User.findByPk(userId);
  if (!user) {
    throw httpError('Usuário não encontrado', 404);
  }

  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name) throw httpError('Nome é obrigatório', 400);
    user.name = name;
  }

  if (input.email !== undefined) {
    const email = input.email.trim().toLowerCase();
    if (!email) throw httpError('E-mail é obrigatório', 400);

    const duplicate = await User.findOne({
      where: {
        email,
        id: { [Op.ne]: userId },
      },
    });
    if (duplicate) throw httpError('E-mail já cadastrado', 409);
    user.email = email;
  }

  if (input.password !== undefined && input.password !== '') {
    if (input.password.length < 6) {
      throw httpError('A senha deve ter no mínimo 6 caracteres', 400);
    }
    user.passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  }

  if (input.role !== undefined) {
    const nextRole: UserRole = input.role === 'admin' ? 'admin' : 'operador';
    if (user.role === 'admin' && nextRole !== 'admin') {
      const adminCount = await User.count({ where: { role: 'admin', isActive: true } });
      if (adminCount <= 1 && user.isActive) {
        throw httpError('Não é possível remover o último administrador ativo', 400);
      }
    }
    user.role = nextRole;
  }

  if (input.isActive !== undefined) {
    if (user.isActive && input.isActive === false) {
      if (user.id === actorId) {
        throw httpError('Você não pode desativar a própria conta', 400);
      }
      if (user.role === 'admin') {
        const adminCount = await User.count({ where: { role: 'admin', isActive: true } });
        if (adminCount <= 1) {
          throw httpError('Não é possível desativar o último administrador ativo', 400);
        }
      }
    }
    user.isActive = Boolean(input.isActive);
  }

  await user.save();
  return toPublicUser(user);
}

/** Remove usuário (admin). */
export async function deleteUser(actorId: number, userId: number): Promise<void> {
  if (actorId === userId) {
    throw httpError('Você não pode excluir a própria conta', 400);
  }

  const user = await User.findByPk(userId);
  if (!user) {
    throw httpError('Usuário não encontrado', 404);
  }

  if (user.role === 'admin' && user.isActive) {
    const adminCount = await User.count({ where: { role: 'admin', isActive: true } });
    if (adminCount <= 1) {
      throw httpError('Não é possível excluir o último administrador ativo', 400);
    }
  }

  await user.destroy();
}
