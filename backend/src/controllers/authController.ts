import { Request, Response } from 'express';
import * as authService from '../services/authService';
import { UserRole } from '../models/User';

function getErrorStatus(error: unknown): number {
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const status = (error as { status?: unknown }).status;
    if (typeof status === 'number') return status;
  }
  return 500;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Erro interno do servidor';
}

/** POST /api/auth/register */
export async function register(req: Request, res: Response): Promise<void> {
  try {
    const { name, email, password, role } = req.body as {
      name?: string;
      email?: string;
      password?: string;
      role?: UserRole;
    };

    const result = await authService.registerUser({
      name: name ?? '',
      email: email ?? '',
      password: password ?? '',
      role,
    });

    res.status(201).json(result);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** POST /api/auth/login */
export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body as {
      email?: string;
      password?: string;
    };

    const result = await authService.loginUser({
      email: email ?? '',
      password: password ?? '',
    });

    res.status(200).json(result);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** GET /api/auth/me — rota protegida */
export async function me(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Não autenticado' });
      return;
    }

    const profile = await authService.getProfile(req.user.id);
    res.status(200).json(profile);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/**
 * PUT /api/auth/password — altera a senha do usuário autenticado
 * Body: { currentPassword, newPassword }
 */
export async function changePassword(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Não autenticado' });
      return;
    }

    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };

    await authService.changePassword(
      req.user.id,
      currentPassword ?? '',
      newPassword ?? ''
    );

    res.status(200).json({ message: 'Senha alterada com sucesso' });
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}
