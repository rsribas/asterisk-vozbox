import { api } from './api'
import type { FacilidadeFilters, FacilidadeListResponse } from '@/types/api'

/** Lista eventos de facilidade (Folha de Ponto usa code=1,2). */
export async function fetchFacilidades(
  params: FacilidadeFilters
): Promise<FacilidadeListResponse> {
  const { data } = await api.get<FacilidadeListResponse>('/facilidade', { params })
  return data
}

/** Baixa o PDF da Folha de Ponto (codes 1 e 2). */
export async function downloadFolhaPontoPdf(params: {
  extension?: string
  dataInicio: string
  dataFim: string
}): Promise<void> {
  try {
    const response = await api.get('/facilidade/folha-ponto/pdf', {
      params,
      responseType: 'blob',
    })

    const blob = new Blob([response.data], { type: 'application/pdf' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const inicio = params.dataInicio || 'inicio'
    const fim = params.dataFim || 'fim'
    link.href = url
    link.download = `folha-ponto-${inicio}_${fim}.pdf`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  } catch (err) {
    const axiosErr = err as { response?: { data?: Blob } }
    const data = axiosErr.response?.data
    if (data instanceof Blob && data.type.includes('json')) {
      const text = await data.text()
      try {
        const parsed = JSON.parse(text) as { message?: string }
        throw Object.assign(new Error(parsed.message || 'Falha ao gerar PDF'), {
          response: { data: parsed },
        })
      } catch (inner) {
        if (inner instanceof Error && 'response' in inner) throw inner
      }
    }
    throw err
  }
}
