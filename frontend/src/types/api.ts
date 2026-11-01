export interface DashboardMetrics {
  totalChamadas: number
  chamadasAtendidas: number
  chamadasNaoAtendidas: number
  tempoMedioConversacao: number
  periodo: {
    dataInicio: string | null
    dataFim: string | null
  }
}

export interface CdrRecord {
  calldate: string
  clid: string
  src: string
  dst: string
  dcontext: string
  channel: string
  dstchannel: string
  lastapp: string
  lastdata: string
  duration: number
  billsec: number
  disposition: string
  uniqueid: string
  accountcode: string
  userfield: string
}

export interface CdrListResponse {
  data: CdrRecord[]
  pagination: {
    total: number
    limit: number
    offset: number
    page: number
    totalPages: number
  }
}

export interface CdrFilters {
  dataInicio?: string
  dataFim?: string
  src?: string
  dst?: string
  disposition?: string
  limit?: number
  offset?: number
}

export interface RankingRamalItem {
  ramal: string
  total: number
}

export interface RankingRamalResponse {
  data: RankingRamalItem[]
  totalLigacoes: number
  accountcode: string
  periodo: {
    dataInicio: string | null
    dataFim: string | null
  }
}

export interface TodoItem {
  id: number
  userId: number
  title: string
  description: string | null
  phone: string | null
  dueAt: string | null
  isDone: boolean
  createdAt: string
  updatedAt: string
}

export interface TodoPayload {
  title: string
  description?: string | null
  phone?: string | null
  dueAt?: string | null
  isDone?: boolean
}
