import { api } from './api'
import type { TodoItem, TodoPayload } from '@/types/api'

export async function fetchTodos(isDone?: boolean): Promise<TodoItem[]> {
  const params = typeof isDone === 'boolean' ? { isDone: String(isDone) } : undefined
  const { data } = await api.get<{ data: TodoItem[] }>('/todos', { params })
  return data.data
}

export async function createTodo(payload: TodoPayload): Promise<TodoItem> {
  const { data } = await api.post<TodoItem>('/todos', payload)
  return data
}

export async function updateTodo(id: number, payload: Partial<TodoPayload>): Promise<TodoItem> {
  const { data } = await api.put<TodoItem>(`/todos/${id}`, payload)
  return data
}

export async function toggleTodo(id: number): Promise<TodoItem> {
  const { data } = await api.patch<TodoItem>(`/todos/${id}/toggle`)
  return data
}

export async function deleteTodo(id: number): Promise<void> {
  await api.delete(`/todos/${id}`)
}
