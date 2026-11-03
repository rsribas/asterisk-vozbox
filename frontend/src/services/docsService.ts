import { api } from './api'

export interface DocListItem {
  slug: string
  title: string
  updatedAt: string | null
}

export interface DocDetail extends DocListItem {
  content: string
}

export async function fetchDocs(): Promise<DocListItem[]> {
  const { data } = await api.get<{ data: DocListItem[] }>('/docs')
  return data.data
}

export async function fetchDoc(slug: string): Promise<DocDetail> {
  const { data } = await api.get<DocDetail>(`/docs/${encodeURIComponent(slug)}`)
  return data
}

export async function createDoc(payload: {
  slug: string
  content?: string
}): Promise<DocDetail> {
  const { data } = await api.post<DocDetail>('/docs', payload)
  return data
}

export async function updateDoc(slug: string, content: string): Promise<DocDetail> {
  const { data } = await api.put<DocDetail>(`/docs/${encodeURIComponent(slug)}`, { content })
  return data
}

export async function deleteDoc(slug: string): Promise<void> {
  await api.delete(`/docs/${encodeURIComponent(slug)}`)
}
