import { api } from './api'
import type {
  PartialRecordFilters,
  PartialRecordItem,
  PartialRecordListResponse,
} from '@/types/api'

export async function fetchRecords(
  filters: PartialRecordFilters = {}
): Promise<PartialRecordListResponse> {
  const { data } = await api.get<PartialRecordListResponse>('/records', {
    params: {
      status: filters.status,
      type: filters.type,
      src: filters.src || undefined,
      dst: filters.dst || undefined,
      limit: filters.limit,
      offset: filters.offset,
    },
  })
  return data
}

/** Marca o registro como concluído (status = 0). */
export async function completeRecord(id: number): Promise<PartialRecordItem> {
  const { data } = await api.patch<PartialRecordItem>(`/records/${id}/complete`)
  return data
}
