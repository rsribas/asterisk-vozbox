import { Op, WhereOptions, fn, col, literal } from 'sequelize';
import { sequelizeCdr } from '../config/database';
import { Cdr } from '../models/Cdr';

/** Limite máximo de registros por página (tabela CDR é massiva). */
export const CDR_MAX_LIMIT = 100;
export const CDR_DEFAULT_LIMIT = 20;

/** Accountcodes conhecidos na consulta CDR */
export const CDR_KNOWN_ACCOUNTCODES = ['1', '1.01', '2', '2.01', '9'] as const;

/** Valor especial do filtro: qualquer accountcode fora da lista conhecida */
export const CDR_ACCOUNTCODE_OUTRAS = 'outras';

export interface CdrListFilters {
  dataInicio?: string;
  dataFim?: string;
  src?: string;
  dst?: string;
  disposition?: string;
  /** Exact: 1 | 1.01 | 2 | 2.01 | 9 | outras */
  accountcode?: string;
  limit?: number;
  offset?: number;
}

export interface CdrListResult {
  data: Cdr[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    page: number;
    totalPages: number;
  };
}

export interface DashboardMetrics {
  totalChamadas: number;
  chamadasAtendidas: number;
  chamadasNaoAtendidas: number;
  tempoMedioConversacao: number;
  periodo: {
    dataInicio: string | null;
    dataFim: string | null;
  };
}

export interface DashboardFilters {
  dataInicio?: string;
  dataFim?: string;
}

/**
 * Offset fixo de Brasília (Brasil sem horário de verão desde 2019).
 * Usado nos filtros de calldate para bater com o DATETIME do Asterisk.
 */
const BRAZIL_OFFSET = '-03:00';

/** Converte YYYY-MM-DD para início do dia em Brasília (00:00:00.000-03:00). */
function parseDataInicio(dataInicio: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dataInicio)) {
    return new Date(`${dataInicio}T00:00:00.000${BRAZIL_OFFSET}`);
  }
  return new Date(dataInicio);
}

/** Converte YYYY-MM-DD para o fim do dia em Brasília (23:59:59.999-03:00). */
function parseDataFim(dataFim: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dataFim)) {
    return new Date(`${dataFim}T23:59:59.999${BRAZIL_OFFSET}`);
  }
  return new Date(dataFim);
}

/** Escapa curingas do LIKE para o termo digitado pelo usuário. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * Monta o WHERE dinâmico reutilizável pela listagem e pelo dashboard.
 * Filtro de origem cobre src + ramal entre aspas do clid + número entre <>.
 */
function buildCdrWhere(filters: {
  dataInicio?: string;
  dataFim?: string;
  src?: string;
  dst?: string;
  disposition?: string;
  accountcode?: string;
}): WhereOptions {
  const where: WhereOptions = {};
  /** Condições compostas (Op.or) entram em Op.and para não se sobrescreverem. */
  const andConditions: WhereOptions[] = [];

  if (filters.dataInicio || filters.dataFim) {
    const calldateFilter: Record<string | symbol, Date> = {};

    if (filters.dataInicio) {
      calldateFilter[Op.gte] = parseDataInicio(filters.dataInicio);
    }
    if (filters.dataFim) {
      calldateFilter[Op.lte] = parseDataFim(filters.dataFim);
    }

    Object.assign(where, { calldate: calldateFilter });
  }

  if (filters.src?.trim()) {
    const term = escapeLike(filters.src.trim());

    // Origem aceita:
    // - src (campo Asterisk)
    // - ramal entre aspas do clid: "1001" <...>
    // - número do caller id entre <>: "Nome" <1001>
    // - clid puro começando pelo termo
    andConditions.push({
      [Op.or]: [
        { src: { [Op.like]: `${term}%` } },
        { clid: { [Op.like]: `%"${term}%` } },
        { clid: { [Op.like]: `%<${term}%` } },
        { clid: { [Op.like]: `${term}%` } },
      ],
    });
  }

  if (filters.dst?.trim()) {
    Object.assign(where, { dst: { [Op.like]: `${escapeLike(filters.dst.trim())}%` } });
  }

  if (filters.disposition?.trim()) {
    Object.assign(where, { disposition: filters.disposition.trim().toUpperCase() });
  }

  const accountcode = filters.accountcode?.trim();
  if (accountcode) {
    if (accountcode === CDR_ACCOUNTCODE_OUTRAS) {
      // Qualquer valor fora dos códigos mapeados (inclui vazio/NULL)
      andConditions.push({
        [Op.or]: [
          { accountcode: { [Op.notIn]: [...CDR_KNOWN_ACCOUNTCODES] } },
          { accountcode: { [Op.is]: null } },
          { accountcode: '' },
        ],
      });
    } else if ((CDR_KNOWN_ACCOUNTCODES as readonly string[]).includes(accountcode)) {
      Object.assign(where, { accountcode });
    }
  }

  if (andConditions.length === 1) {
    Object.assign(where, andConditions[0]);
  } else if (andConditions.length > 1) {
    Object.assign(where, { [Op.and]: andConditions });
  }

  return where;
}

function parsePagination(limit?: number, offset?: number): { limit: number; offset: number } {
  const parsedLimit = Number(limit);
  const parsedOffset = Number(offset);

  const safeLimit =
    Number.isFinite(parsedLimit) && parsedLimit > 0
      ? Math.min(Math.floor(parsedLimit), CDR_MAX_LIMIT)
      : CDR_DEFAULT_LIMIT;

  const safeOffset =
    Number.isFinite(parsedOffset) && parsedOffset >= 0 ? Math.floor(parsedOffset) : 0;

  return { limit: safeLimit, offset: safeOffset };
}

/**
 * Lista registros CDR com filtros dinâmicos e paginação severa.
 */
export async function listCdr(filters: CdrListFilters): Promise<CdrListResult> {
  const { limit, offset } = parsePagination(filters.limit, filters.offset);
  const where = buildCdrWhere(filters);

  const { rows, count } = await Cdr.findAndCountAll({
    where,
    limit,
    offset,
    order: [
      ['calldate', 'DESC'],
      ['uniqueid', 'DESC'],
    ],
  });

  return {
    data: rows,
    pagination: {
      total: count,
      limit,
      offset,
      page: Math.floor(offset / limit) + 1,
      totalPages: count === 0 ? 0 : Math.ceil(count / limit),
    },
  };
}

/**
 * Métricas do Dashboard:
 * - total de chamadas
 * - atendidas (disposition = ANSWERED)
 * - não atendidas (demais disposições)
 * - tempo médio de conversação (AVG billsec das atendidas)
 */
export async function getDashboardMetrics(
  filters: DashboardFilters = {}
): Promise<DashboardMetrics> {
  const where = buildCdrWhere(filters);

  const [totals] = (await Cdr.findAll({
    attributes: [
      [fn('COUNT', col('uniqueid')), 'totalChamadas'],
      [
        fn('SUM', literal(`CASE WHEN disposition = 'ANSWERED' THEN 1 ELSE 0 END`)),
        'chamadasAtendidas',
      ],
      [
        fn(
          'SUM',
          literal(
            `CASE WHEN disposition <> 'ANSWERED' OR disposition IS NULL THEN 1 ELSE 0 END`
          )
        ),
        'chamadasNaoAtendidas',
      ],
      [
        fn(
          'AVG',
          literal(`CASE WHEN disposition = 'ANSWERED' THEN billsec ELSE NULL END`)
        ),
        'tempoMedioConversacao',
      ],
    ],
    where,
    raw: true,
  })) as unknown as Array<{
    totalChamadas: string | number | null;
    chamadasAtendidas: string | number | null;
    chamadasNaoAtendidas: string | number | null;
    tempoMedioConversacao: string | number | null;
  }>;

  const totalChamadas = Number(totals?.totalChamadas ?? 0);
  const chamadasAtendidas = Number(totals?.chamadasAtendidas ?? 0);
  const chamadasNaoAtendidas = Number(totals?.chamadasNaoAtendidas ?? 0);
  const tempoMedioRaw = Number(totals?.tempoMedioConversacao ?? 0);

  return {
    totalChamadas,
    chamadasAtendidas,
    chamadasNaoAtendidas,
    tempoMedioConversacao: Number.isFinite(tempoMedioRaw)
      ? Math.round(tempoMedioRaw * 100) / 100
      : 0,
    periodo: {
      dataInicio: filters.dataInicio ?? null,
      dataFim: filters.dataFim ?? null,
    },
  };
}

/** Accountcode usado no ranking de ligações por ramal (telemarketing). */
export const RANKING_ACCOUNTCODE = '2.01';

/**
 * Expressão MySQL: extrai o valor entre aspas duplas do clid
 * Ex.: `"1001" <SIP/...>` → `1001`
 */
const RAMAL_FROM_CLID_SQL = `TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(clid, '"', 2), '"', -1))`;

export interface RankingRamalItem {
  ramal: string;
  total: number;
}

export interface RankingRamalResult {
  data: RankingRamalItem[];
  totalLigacoes: number;
  accountcode: string;
  periodo: {
    dataInicio: string | null;
    dataFim: string | null;
  };
}

/**
 * Ranking de ligações por ramal (valor entre aspas do Caller ID).
 * Considera apenas registros com accountcode = '2.01'.
 */
export async function getRankingByRamal(
  filters: DashboardFilters = {}
): Promise<RankingRamalResult> {
  const where: WhereOptions = {
    accountcode: RANKING_ACCOUNTCODE,
    clid: { [Op.like]: '%"%' },
  };

  if (filters.dataInicio || filters.dataFim) {
    const calldateFilter: Record<string | symbol, Date> = {};
    if (filters.dataInicio) {
      calldateFilter[Op.gte] = parseDataInicio(filters.dataInicio);
    }
    if (filters.dataFim) {
      calldateFilter[Op.lte] = parseDataFim(filters.dataFim);
    }
    Object.assign(where, { calldate: calldateFilter });
  }

  const rows = (await Cdr.findAll({
    attributes: [
      [literal(RAMAL_FROM_CLID_SQL), 'ramal'],
      [fn('COUNT', literal('*')), 'total'],
    ],
    where,
    group: [literal(RAMAL_FROM_CLID_SQL) as unknown as string],
    order: [[literal('total'), 'DESC']],
    raw: true,
  })) as unknown as Array<{ ramal: string; total: string | number }>;

  const data: RankingRamalItem[] = rows
    .map((row) => ({
      ramal: String(row.ramal ?? '').trim(),
      total: Number(row.total ?? 0),
    }))
    .filter((row) => row.ramal.length > 0);

  const totalLigacoes = data.reduce((acc, item) => acc + item.total, 0);

  return {
    data,
    totalLigacoes,
    accountcode: RANKING_ACCOUNTCODE,
    periodo: {
      dataInicio: filters.dataInicio ?? null,
      dataFim: filters.dataFim ?? null,
    },
  };
}

export interface GestaoIndicadoresFilters {
  ramal: string;
  data: string;
  /** Segundos para SLA (padrão 20) */
  slaSegundos?: number;
}

export interface GestaoMetricValue {
  value: number | null;
  unit: 'seconds' | 'percent' | 'rate' | 'count' | 'score';
  available: boolean;
  note: string;
}

export interface GestaoIndicadoresResult {
  accountcode: string;
  ramal: string;
  data: string;
  slaSegundos: number;
  totais: {
    totalChamadas: number;
    atendidas: number;
    naoAtendidas: number;
    busy: number;
    failed: number;
    somaBillsec: number;
    somaDuration: number;
    primeiraChamada: string | null;
    ultimaChamada: string | null;
    jornadaSegundos: number;
    /** Tempo ocioso absoluto (jornada − SUM billsec) */
    idleSegundos: number;
  };
  produtividade: {
    tma: GestaoMetricValue;
    tme: GestaoMetricValue;
    taxaOcupacao: GestaoMetricValue;
    /** Idle time — complemento da ocupação */
    tempoOciosidade: GestaoMetricValue;
    cph: GestaoMetricValue;
  };
  qualidade: {
    fcr: GestaoMetricValue;
    sla: GestaoMetricValue;
    taxaAbandono: GestaoMetricValue;
    nps: GestaoMetricValue;
  };
  conversao: {
    taxaConversao: GestaoMetricValue;
    contactabilidade: GestaoMetricValue;
    taxaRecusa: GestaoMetricValue;
  };
}

function unavailable(note: string, unit: GestaoMetricValue['unit'] = 'percent'): GestaoMetricValue {
  return { value: null, unit, available: false, note };
}

function metric(
  value: number | null,
  unit: GestaoMetricValue['unit'],
  note: string
): GestaoMetricValue {
  return {
    value: value === null || !Number.isFinite(value) ? null : Math.round(value * 100) / 100,
    unit,
    available: value !== null && Number.isFinite(value),
    note,
  };
}

/**
 * Lista ramais com ligações accountcode=2.01 no dia informado
 * (valor entre aspas do clid).
 */
export async function listRamaisGestao(data: string): Promise<string[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    throw Object.assign(new Error('Data inválida. Use YYYY-MM-DD'), { status: 400 });
  }

  const where: WhereOptions = {
    accountcode: RANKING_ACCOUNTCODE,
    clid: { [Op.like]: '%"%' },
    calldate: {
      [Op.gte]: parseDataInicio(data),
      [Op.lte]: parseDataFim(data),
    },
  };

  const rows = (await Cdr.findAll({
    attributes: [[literal(RAMAL_FROM_CLID_SQL), 'ramal']],
    where,
    group: [literal(RAMAL_FROM_CLID_SQL) as unknown as string],
    order: [[literal('ramal'), 'ASC']],
    raw: true,
  })) as unknown as Array<{ ramal: string }>;

  return rows
    .map((r) => String(r.ramal ?? '').trim())
    .filter((r) => r.length > 0);
}

/**
 * Indicadores de gestão por ramal + dia (somente accountcode 2.01).
 *
 * Calculáveis via CDR Asterisk:
 * - TMA, TME, ocupação, CPH, SLA (ring≤N s), abandono (NO ANSWER), contactabilidade
 *
 * Indisponíveis sem CRM/pesquisa/códigos de resultado:
 * - FCR, NPS, conversão, recusa formal
 */
export async function getGestaoIndicadores(
  filters: GestaoIndicadoresFilters
): Promise<GestaoIndicadoresResult> {
  const ramal = filters.ramal?.trim();
  if (!ramal) {
    throw Object.assign(new Error('Informe o ramal'), { status: 400 });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(filters.data)) {
    throw Object.assign(new Error('Data inválida. Use YYYY-MM-DD'), { status: 400 });
  }

  const slaSegundos = Math.min(
    Math.max(Number(filters.slaSegundos) || 20, 1),
    300
  );

  const where: WhereOptions = {
    accountcode: RANKING_ACCOUNTCODE,
    calldate: {
      [Op.gte]: parseDataInicio(filters.data),
      [Op.lte]: parseDataFim(filters.data),
    },
    [Op.and]: [literal(`${RAMAL_FROM_CLID_SQL} = ${sequelizeCdr.escape(ramal)}`)],
  };

  const [row] = (await Cdr.findAll({
    attributes: [
      [fn('COUNT', literal('*')), 'totalChamadas'],
      [
        fn('SUM', literal(`CASE WHEN disposition = 'ANSWERED' THEN 1 ELSE 0 END`)),
        'atendidas',
      ],
      [
        fn('SUM', literal(`CASE WHEN disposition = 'NO ANSWER' THEN 1 ELSE 0 END`)),
        'noAnswer',
      ],
      [fn('SUM', literal(`CASE WHEN disposition = 'BUSY' THEN 1 ELSE 0 END`)), 'busy'],
      [fn('SUM', literal(`CASE WHEN disposition = 'FAILED' THEN 1 ELSE 0 END`)), 'failed'],
      [
        fn('AVG', literal(`CASE WHEN disposition = 'ANSWERED' THEN billsec ELSE NULL END`)),
        'tma',
      ],
      [
        fn(
          'AVG',
          literal(
            `CASE WHEN disposition = 'ANSWERED' THEN GREATEST(duration - billsec, 0) ELSE NULL END`
          )
        ),
        'tme',
      ],
      [
        fn(
          'SUM',
          literal(
            `CASE WHEN disposition = 'ANSWERED' AND GREATEST(duration - billsec, 0) <= ${slaSegundos} THEN 1 ELSE 0 END`
          )
        ),
        'slaOk',
      ],
      [fn('SUM', literal(`COALESCE(billsec, 0)`)), 'somaBillsec'],
      [fn('SUM', literal(`COALESCE(duration, 0)`)), 'somaDuration'],
      [fn('MIN', col('calldate')), 'primeira'],
      [fn('MAX', col('calldate')), 'ultima'],
    ],
    where,
    raw: true,
  })) as unknown as Array<{
    totalChamadas: string | number | null;
    atendidas: string | number | null;
    noAnswer: string | number | null;
    busy: string | number | null;
    failed: string | number | null;
    tma: string | number | null;
    tme: string | number | null;
    slaOk: string | number | null;
    somaBillsec: string | number | null;
    somaDuration: string | number | null;
    primeira: Date | string | null;
    ultima: Date | string | null;
  }>;

  const totalChamadas = Number(row?.totalChamadas ?? 0);
  const atendidas = Number(row?.atendidas ?? 0);
  const noAnswer = Number(row?.noAnswer ?? 0);
  const busy = Number(row?.busy ?? 0);
  const failed = Number(row?.failed ?? 0);
  const somaBillsec = Number(row?.somaBillsec ?? 0);
  const somaDuration = Number(row?.somaDuration ?? 0);
  const slaOk = Number(row?.slaOk ?? 0);

  const primeira = row?.primeira ? new Date(row.primeira) : null;
  const ultima = row?.ultima ? new Date(row.ultima) : null;
  let jornadaSegundos = 0;
  if (primeira && ultima) {
    jornadaSegundos = Math.max(0, Math.floor((ultima.getTime() - primeira.getTime()) / 1000));
  }

  const tmaRaw = row?.tma !== null && row?.tma !== undefined ? Number(row.tma) : null;
  const tmeRaw = row?.tme !== null && row?.tme !== undefined ? Number(row.tme) : null;

  // Ocupação: tempo em conversa / jornada observada no dia (1ª→última chamada)
  let ocupacao: number | null = null;
  if (jornadaSegundos > 0) {
    ocupacao = (somaBillsec / jornadaSegundos) * 100;
  }

  // Idle time: jornada − tempo falando (billsec). Complemento da ocupação.
  const idleSegundos =
    jornadaSegundos > 0 ? Math.max(0, jornadaSegundos - somaBillsec) : 0;
  let idlePercent: number | null = null;
  if (jornadaSegundos > 0) {
    idlePercent = (idleSegundos / jornadaSegundos) * 100;
  }

  // CPH: chamadas / horas de jornada observada
  let cph: number | null = null;
  if (jornadaSegundos > 0) {
    cph = totalChamadas / (jornadaSegundos / 3600);
  } else if (totalChamadas > 0) {
    cph = totalChamadas; // tudo no mesmo instante → 1 “hora” simbólica
  }

  const contactabilidade = totalChamadas > 0 ? (atendidas / totalChamadas) * 100 : null;
  const abandono = totalChamadas > 0 ? (noAnswer / totalChamadas) * 100 : null;
  // SLA outbound aproximado: % das atendidas com ring time ≤ limiar
  const sla = atendidas > 0 ? (slaOk / atendidas) * 100 : null;

  return {
    accountcode: RANKING_ACCOUNTCODE,
    ramal,
    data: filters.data,
    slaSegundos,
    totais: {
      totalChamadas,
      atendidas,
      naoAtendidas: totalChamadas - atendidas,
      busy,
      failed,
      somaBillsec,
      somaDuration,
      primeiraChamada: primeira ? primeira.toISOString() : null,
      ultimaChamada: ultima ? ultima.toISOString() : null,
      jornadaSegundos,
      idleSegundos,
    },
    produtividade: {
      tma: metric(
        atendidas > 0 ? tmaRaw : null,
        'seconds',
        'AVG(billsec) das chamadas ANSWERED — tempo médio de conversa'
      ),
      tme: metric(
        atendidas > 0 ? tmeRaw : null,
        'seconds',
        'AVG(duration − billsec) nas ANSWERED — tempo médio de toque/espera até atender'
      ),
      taxaOcupacao: metric(
        ocupacao,
        'percent',
        'SUM(billsec) ÷ jornada (1ª→última chamada do dia). Sem login/logout de agente no CDR.'
      ),
      tempoOciosidade: metric(
        jornadaSegundos > 0 ? idleSegundos : null,
        'seconds',
        idlePercent !== null
          ? `Idle time = jornada − SUM(billsec). Equivale a ${idlePercent.toFixed(1)}% da jornada observada.`
          : 'Idle time = jornada − SUM(billsec). Sem jornada observável no dia.'
      ),
      cph: metric(
        cph,
        'rate',
        'Total de chamadas ÷ horas entre a 1ª e a última do dia no ramal'
      ),
    },
    qualidade: {
      fcr: unavailable(
        'FCR exige código de resolução no CRM/userfield — não disponível no CDR Asterisk'
      ),
      sla: metric(
        sla,
        'percent',
        `% das ANSWERED com (duration−billsec) ≤ ${slaSegundos}s (proxy de SLA para discador)`
      ),
      taxaAbandono: metric(
        abandono,
        'percent',
        '% de NO ANSWER sobre o total (proxy de abandono/não completada no outbound)'
      ),
      nps: unavailable(
        'NPS exige pesquisa pós-atendimento — não há score no CDR',
        'score'
      ),
    },
    conversao: {
      taxaConversao: unavailable(
        'Conversão exige resultado de venda/agendamento — não está no CDR'
      ),
      contactabilidade: metric(
        contactabilidade,
        'percent',
        '% ANSWERED / total — conseguiu falar com alguém no destino'
      ),
      taxaRecusa: unavailable(
        'Recusa formal (não ligar mais) exige tipificação — BUSY ≠ recusa comercial'
      ),
    },
  };
}
