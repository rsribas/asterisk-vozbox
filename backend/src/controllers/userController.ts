import { Request, Response } from 'express';
import * as userService from '../services/userService';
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

/** GET /api/users */
export async function list(_req: Request, res: Response): Promise<void> {
  try {
    const users = await userService.listUsers();
    res.status(200).json({ data: users });
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** POST /api/users */
export async function create(req: Request, res: Response): Promise<void> {
  try {
    const { name, email, password, role, isActive } = req.body as {
      name?: string;
      email?: string;
      password?: string;
      role?: UserRole;
      isActive?: boolean;
    };

    const user = await userService.createUser({
      name: name ?? '',
      email: email ?? '',
      password: password ?? '',
      role,
      isActive,
    });

    res.status(201).json(user);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** PUT /api/users/:id */
export async function update(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Não autenticado' });
      return;
    }

    const userId = Number(req.params.id);
    if (!Number.isFinite(userId) || userId <= 0) {
      res.status(400).json({ message: 'ID inválido' });
      return;
    }

    const { name, email, password, role, isActive } = req.body as {
      name?: string;
      email?: string;
      password?: string;
      role?: UserRole;
      isActive?: boolean;
    };

    const user = await userService.updateUser(req.user.id, userId, {
      name,
      email,
      password,
      role,
      isActive,
    });

    res.status(200).json(user);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** DELETE /api/users/:id */
export async function remove(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ message: 'Não autenticado' });
      return;
    }

    const userId = Number(req.params.id);
    if (!Number.isFinite(userId) || userId <= 0) {
      res.status(400).json({ message: 'ID inválido' });
      return;
    }

    await userService.deleteUser(req.user.id, userId);
    res.status(204).send();
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}
