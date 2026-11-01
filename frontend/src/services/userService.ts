import { api } from './api'

export type UserRole = 'admin' | 'operador'

export interface ManagedUser {
  id: number
  name: string
  email: string
  role: UserRole
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface UserPayload {
  name: string
  email: string
  password?: string
  role: UserRole
  isActive: boolean
}

export async function fetchUsers(): Promise<ManagedUser[]> {
  const { data } = await api.get<{ data: ManagedUser[] }>('/users')
  return data.data
}

export async function createUser(payload: UserPayload): Promise<ManagedUser> {
  const { data } = await api.post<ManagedUser>('/users', payload)
  return data
}

export async function updateUser(id: number, payload: UserPayload): Promise<ManagedUser> {
  const { data } = await api.put<ManagedUser>(`/users/${id}`, payload)
  return data
}

export async function deleteUser(id: number): Promise<void> {
  await api.delete(`/users/${id}`)
}
