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
  /** 1 | 1.01 | 2 | 2.01 | 9 | outras */
  accountcode?: string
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

export interface GestaoMetricValue {
  value: number | null
  unit: 'seconds' | 'percent' | 'rate' | 'count' | 'score'
  available: boolean
  note: string
}

export interface GestaoIndicadoresResponse {
  accountcode: string
  ramal: string
  data: string
  slaSegundos: number
  totais: {
    totalChamadas: number
    atendidas: number
    naoAtendidas: number
    busy: number
    failed: number
    somaBillsec: number
    somaDuration: number
    primeiraChamada: string | null
    ultimaChamada: string | null
    jornadaSegundos: number
    idleSegundos: number
  }
  produtividade: {
    tma: GestaoMetricValue
    tme: GestaoMetricValue
    taxaOcupacao: GestaoMetricValue
    tempoOciosidade: GestaoMetricValue
    cph: GestaoMetricValue
  }
  qualidade: {
    fcr: GestaoMetricValue
    sla: GestaoMetricValue
    taxaAbandono: GestaoMetricValue
    nps: GestaoMetricValue
  }
  conversao: {
    taxaConversao: GestaoMetricValue
    contactabilidade: GestaoMetricValue
    taxaRecusa: GestaoMetricValue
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

/** Status: 1 = pendente, 0 = concluído */
export type PartialRecordStatus = 0 | 1

/** Tipo: 1=cemig, 3=pix, 4=adm, 5=cartao credito, 6=boleto, 7=copasa, 8=ficha nova */
export type PartialRecordType = 1 | 3 | 4 | 5 | 6 | 7 | 8

export interface PartialRecordCompletedBy {
  id: number
  name: string
  email: string
}

export interface PartialRecordItem {
  id: number
  src: string
  dst: string
  status: PartialRecordStatus
  type: PartialRecordType
  typeLabel: string
  userfield: string
  audioUrl: string | null
  completedByUserId: number | null
  completedBy: PartialRecordCompletedBy | null
  createdAt: string
}

export interface PartialRecordListResponse {
  data: PartialRecordItem[]
  pagination: {
    total: number
    limit: number
    offset: number
    page: number
    totalPages: number
  }
}

export interface PartialRecordFilters {
  status?: PartialRecordStatus
  type?: PartialRecordType
  src?: string
  dst?: string
  limit?: number
  offset?: number
}

/** Códigos de facilidade PABX: 1=entrada, 2=saída (ponto); extensível. */
export type FacilidadeCode = 1 | 2

export interface FacilidadeItem {
  id: number
  extension: string
  code: FacilidadeCode
  codeLabel: string
  uniqueid: string | null
  createdAt: string
}

export interface FacilidadeListResponse {
  data: FacilidadeItem[]
  pagination: {
    total: number
    limit: number
    offset: number
    page: number
    totalPages: number
  }
}

export interface FacilidadeFilters {
  extension?: string
  /** Um código ou lista "1,2" */
  code?: string
  dataInicio?: string
  dataFim?: string
  limit?: number
  offset?: number
}

