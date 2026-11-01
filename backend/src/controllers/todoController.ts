import { Request, Response } from 'express';
import * as todoService from '../services/todoService';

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

function requireUserId(req: Request, res: Response): number | null {
  if (!req.user) {
    res.status(401).json({ message: 'Não autenticado' });
    return null;
  }
  return req.user.id;
}

/** GET /api/todos */
export async function list(req: Request, res: Response): Promise<void> {
  try {
    const userId = requireUserId(req, res);
    if (userId === null) return;

    const { isDone } = req.query as { isDone?: string };
    let isDoneFilter: boolean | undefined;

    if (isDone === 'true') isDoneFilter = true;
    if (isDone === 'false') isDoneFilter = false;

    const todos = await todoService.listTodos(userId, { isDone: isDoneFilter });
    res.status(200).json({ data: todos });
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** POST /api/todos */
export async function create(req: Request, res: Response): Promise<void> {
  try {
    const userId = requireUserId(req, res);
    if (userId === null) return;

    const { title, description, phone, dueAt } = req.body as {
      title?: string;
      description?: string | null;
      phone?: string | null;
      dueAt?: string | null;
    };

    const todo = await todoService.createTodo(userId, {
      title: title ?? '',
      description,
      phone,
      dueAt,
    });

    res.status(201).json(todo);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** PUT /api/todos/:id */
export async function update(req: Request, res: Response): Promise<void> {
  try {
    const userId = requireUserId(req, res);
    if (userId === null) return;

    const todoId = Number(req.params.id);
    if (!Number.isFinite(todoId) || todoId <= 0) {
      res.status(400).json({ message: 'ID inválido' });
      return;
    }

    const { title, description, phone, dueAt, isDone } = req.body as {
      title?: string;
      description?: string | null;
      phone?: string | null;
      dueAt?: string | null;
      isDone?: boolean;
    };

    const todo = await todoService.updateTodo(userId, todoId, {
      title,
      description,
      phone,
      dueAt,
      isDone,
    });

    res.status(200).json(todo);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** PATCH /api/todos/:id/toggle */
export async function toggle(req: Request, res: Response): Promise<void> {
  try {
    const userId = requireUserId(req, res);
    if (userId === null) return;

    const todoId = Number(req.params.id);
    if (!Number.isFinite(todoId) || todoId <= 0) {
      res.status(400).json({ message: 'ID inválido' });
      return;
    }

    const todo = await todoService.toggleTodo(userId, todoId);
    res.status(200).json(todo);
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}

/** DELETE /api/todos/:id */
export async function remove(req: Request, res: Response): Promise<void> {
  try {
    const userId = requireUserId(req, res);
    if (userId === null) return;

    const todoId = Number(req.params.id);
    if (!Number.isFinite(todoId) || todoId <= 0) {
      res.status(400).json({ message: 'ID inválido' });
      return;
    }

    await todoService.deleteTodo(userId, todoId);
    res.status(204).send();
  } catch (error) {
    res.status(getErrorStatus(error)).json({ message: getErrorMessage(error) });
  }
}
