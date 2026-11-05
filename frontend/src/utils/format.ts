/** Formata segundos em mm:ss ou hh:mm:ss. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds || 0))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60

  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Fuso padrão da operação (CDR Asterisk e exibição). */
const BRAZIL_TIME_ZONE = 'America/Sao_Paulo'

/**
 * Formata data/hora para exibição pt-BR no fuso de Brasília.
 * Aceita ISO (com Z) ou DATETIME MySQL sem timezone (`YYYY-MM-DD HH:mm:ss`).
 */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'

  const raw = value.trim()
  // DATETIME do MySQL/Asterisk sem TZ → interpreta como horário de Brasília
  const normalized = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(raw) && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(raw)
    ? raw.replace(' ', 'T') + '-03:00'
    : raw

  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleString('pt-BR', {
    timeZone: BRAZIL_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Número com separador de milhar pt-BR. */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat('pt-BR').format(value || 0)
}

/**
 * Rótulo amigável do accountcode do Asterisk.
 * 1=entrada, 1.01=entrada telemarketing, 2=saída, 2.01=saída telemarketing,
 * 9=interna, demais=outras.
 */
export function accountcodeLabel(accountcode: string | null | undefined): string {
  const key = (accountcode || '').trim()
  switch (key) {
    case '1':
      return 'Entrada'
    case '1.01':
      return 'Entrada telemarketing'
    case '2':
      return 'Saída'
    case '2.01':
      return 'Saída telemarketing'
    case '9':
      return 'Interna'
    default:
      return key ? `Outras (${key})` : 'Outras'
  }
}

/** Cor/rótulo visual para disposition do Asterisk. */
export function dispositionStyle(disposition: string): { label: string; className: string } {
  const key = (disposition || '').toUpperCase()
  switch (key) {
    case 'ANSWERED':
      return { label: 'Atendida', className: 'bg-brand-100 text-brand-800' }
    case 'NO ANSWER':
      return { label: 'Não atendida', className: 'bg-amber-100 text-amber-800' }
    case 'BUSY':
      return { label: 'Ocupado', className: 'bg-orange-100 text-orange-800' }
    case 'FAILED':
      return { label: 'Falhou', className: 'bg-red-100 text-red-800' }
    case 'CONGESTION':
      return { label: 'Congestionamento', className: 'bg-ink-100 text-ink-700' }
    default:
      return { label: disposition || '—', className: 'bg-ink-100 text-ink-700' }
  }
}

/** Data de hoje no formato YYYY-MM-DD (input date). */
export function todayInputValue(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Extrai a origem a partir do Caller ID do Asterisk.
 * Usa o valor entre aspas duplas (é onde o ramal/identificação aparece neste CDR).
 * Exemplos:
 *   `"1001" <something>` → `1001`
 *   `"João" <1001>`      → `João`
 *   `<1001>`             → `1001` (fallback)
 *   `1001`               → `1001` (fallback)
 */
export function extractRamalFromClid(clid: string | null | undefined): string {
  if (!clid) return ''

  const trimmed = clid.trim()
  if (!trimmed) return ''

  // Prioridade: conteúdo entre aspas duplas
  const quotedMatch = trimmed.match(/"([^"]*)"/)
  if (quotedMatch) {
    const quoted = quotedMatch[1].trim()
    if (quoted) return quoted
  }

  // Fallback: conteúdo entre < >
  const angleMatch = trimmed.match(/<([^>]+)>/)
  if (angleMatch?.[1]) {
    let candidate = angleMatch[1].trim()
    candidate = candidate.replace(/^(?:PJSIP|SIP|IAX2|Local|DAHDI)\//i, '')
    candidate = candidate.split(/[-;]/)[0]?.trim() || candidate
    return candidate
  }

  return trimmed
}
