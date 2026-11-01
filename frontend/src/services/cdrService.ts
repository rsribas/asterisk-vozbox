import { api } from './api'
import type {
  CdrFilters,
  CdrListResponse,
  DashboardMetrics,
  RankingRamalResponse,
} from '@/types/api'

export async function fetchDashboardMetrics(params: {
  dataInicio?: string
  dataFim?: string
}): Promise<DashboardMetrics> {
  const { data } = await api.get<DashboardMetrics>('/dashboard/metrics', { params })
  return data
}

export async function fetchCdrList(filters: CdrFilters): Promise<CdrListResponse> {
  const { data } = await api.get<CdrListResponse>('/cdr', { params: filters })
  return data
}

export async function fetchRankingRamais(params: {
  dataInicio?: string
  dataFim?: string
}): Promise<RankingRamalResponse> {
  const { data } = await api.get<RankingRamalResponse>('/ranking/ramais', { params })
  return data
}
