import { WhereOptions } from 'sequelize';
import { Todo } from '../models/Todo';

export interface CreateTodoInput {
  title: string;
  description?: string | null;
  phone?: string | null;
  dueAt?: string | null;
}

export interface UpdateTodoInput {
  title?: string;
  description?: string | null;
  phone?: string | null;
  dueAt?: string | null;
  isDone?: boolean;
}

export interface ListTodosFilters {
  isDone?: boolean;
}

function httpError(message: string, status: number): Error {
  return Object.assign(new Error(message), { status });
}

/**
 * Lista os todos do operador autenticado.
 * Ordena pendentes primeiro e, em seguida, por prazo (due_at).
 */
export async function listTodos(
  userId: number,
  filters: ListTodosFilters = {}
): Promise<Todo[]> {
  const where: WhereOptions = { userId };

  if (typeof filters.isDone === 'boolean') {
    Object.assign(where, { isDone: filters.isDone });
  }

  return Todo.findAll({
    where,
    order: [
      ['isDone', 'ASC'],
      ['dueAt', 'ASC'],
      ['id', 'DESC'],
    ],
  });
}

/** Cria um lembrete vinculado ao usuário do JWT. */
export async function createTodo(userId: number, input: CreateTodoInput): Promise<Todo> {
  const title = input.title?.trim() ?? '';

  if (!title) {
    throw httpError('O título é obrigatório', 400);
  }

  if (title.length > 200) {
    throw httpError('O título deve ter no máximo 200 caracteres', 400);
  }

  return Todo.create({
    userId,
    title,
    description: input.description?.trim() || null,
    phone: input.phone?.trim() || null,
    dueAt: input.dueAt ? new Date(input.dueAt) : null,
    isDone: false,
  });
}

/** Busca um todo garantindo que pertence ao usuário autenticado. */
async function findOwnedTodo(userId: number, todoId: number): Promise<Todo> {
  const todo = await Todo.findOne({
    where: {
      id: todoId,
      userId,
    },
  });

  if (!todo) {
    throw httpError('Lembrete não encontrado', 404);
  }

  return todo;
}

/** Atualiza um lembrete do operador (somente o dono). */
export async function updateTodo(
  userId: number,
  todoId: number,
  input: UpdateTodoInput
): Promise<Todo> {
  const todo = await findOwnedTodo(userId, todoId);

  if (input.title !== undefined) {
    const title = input.title.trim();
    if (!title) {
      throw httpError('O título é obrigatório', 400);
    }
    if (title.length > 200) {
      throw httpError('O título deve ter no máximo 200 caracteres', 400);
    }
    todo.title = title;
  }

  if (input.description !== undefined) {
    todo.description = input.description?.trim() || null;
  }

  if (input.phone !== undefined) {
    todo.phone = input.phone?.trim() || null;
  }

  if (input.dueAt !== undefined) {
    todo.dueAt = input.dueAt ? new Date(input.dueAt) : null;
  }

  if (input.isDone !== undefined) {
    todo.isDone = Boolean(input.isDone);
  }

  await todo.save();
  return todo;
}

/** Alterna o status concluído/pendente. */
export async function toggleTodo(userId: number, todoId: number): Promise<Todo> {
  const todo = await findOwnedTodo(userId, todoId);
  todo.isDone = !todo.isDone;
  await todo.save();
  return todo;
}

/** Remove um lembrete do operador (somente o dono). */
export async function deleteTodo(userId: number, todoId: number): Promise<void> {
  const todo = await findOwnedTodo(userId, todoId);
  await todo.destroy();
}
