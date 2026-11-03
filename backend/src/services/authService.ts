import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { User, UserRole } from '../models/User';
import { JwtPayload } from '../middlewares/authMiddleware';

const BCRYPT_ROUNDS = 10;

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

/** Gera o JWT com os dados mínimos do usuário. */
function generateToken(payload: JwtPayload): string {
  const options: SignOptions = {
    expiresIn: env.jwt.expiresIn as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.jwt.secret, options);
}

/** Remove campos sensíveis antes de devolver o usuário na resposta. */
function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

/**
 * Registra um novo usuário com hash de senha e retorna o token JWT.
 */
export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();

  if (!name || !email || !input.password) {
    throw Object.assign(new Error('Nome, e-mail e senha são obrigatórios'), { status: 400 });
  }

  if (input.password.length < 6) {
    throw Object.assign(new Error('A senha deve ter no mínimo 6 caracteres'), { status: 400 });
  }

  const existing = await User.findOne({ where: { email } });
  if (existing) {
    throw Object.assign(new Error('E-mail já cadastrado'), { status: 409 });
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  const user = await User.create({
    name,
    email,
    passwordHash,
    role: input.role ?? 'operador',
  });

  const token = generateToken({
    id: user.id,
    email: user.email,
    role: user.role,
  });

  return { token, user: toPublicUser(user) };
}

/**
 * Autentica o usuário e retorna o token JWT.
 */
export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const email = input.email.trim().toLowerCase();

  if (!email || !input.password) {
    throw Object.assign(new Error('E-mail e senha são obrigatórios'), { status: 400 });
  }

  const user = await User.findOne({ where: { email } });

  if (!user || !user.isActive) {
    throw Object.assign(new Error('Credenciais inválidas'), { status: 401 });
  }

  const passwordOk = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordOk) {
    throw Object.assign(new Error('Credenciais inválidas'), { status: 401 });
  }

  const token = generateToken({
    id: user.id,
    email: user.email,
    role: user.role,
  });

  return { token, user: toPublicUser(user) };
}

/**
 * Retorna o perfil do usuário autenticado (rota protegida).
 */
export async function getProfile(userId: number): Promise<PublicUser> {
  const user = await User.findByPk(userId);

  if (!user || !user.isActive) {
    throw Object.assign(new Error('Usuário não encontrado'), { status: 404 });
  }

  return toPublicUser(user);
}

/**
 * Altera a senha do próprio usuário autenticado.
 * Exige a senha atual correta e nova senha com mínimo de 6 caracteres.
 */
export async function changePassword(
  userId: number,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (!currentPassword || !newPassword) {
    throw Object.assign(new Error('Senha atual e nova senha são obrigatórias'), { status: 400 });
  }

  if (newPassword.length < 6) {
    throw Object.assign(new Error('A nova senha deve ter no mínimo 6 caracteres'), { status: 400 });
  }

  if (currentPassword === newPassword) {
    throw Object.assign(new Error('A nova senha deve ser diferente da senha atual'), {
      status: 400,
    });
  }

  const user = await User.findByPk(userId);
  if (!user || !user.isActive) {
    throw Object.assign(new Error('Usuário não encontrado'), { status: 404 });
  }

  const passwordOk = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!passwordOk) {
    throw Object.assign(new Error('Senha atual incorreta'), { status: 401 });
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await user.save();
}
