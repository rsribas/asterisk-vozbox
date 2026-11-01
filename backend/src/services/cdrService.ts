import { Op, WhereOptions, fn, col, literal } from 'sequelize';
import { Cdr } from '../models/Cdr';

/** Limite máximo de registros por página (tabela CDR é massiva). */
export const CDR_MAX_LIMIT = 100;
export const CDR_DEFAULT_LIMIT = 20;

export interface CdrListFilters {
  dataInicio?: string;
  dataFim?: string;
  src?: string;
  dst?: string;
  disposition?: string;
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

/** Converte data final YYYY-MM-DD para o fim do dia (23:59:59.999). */
function parseDataFim(dataFim: string): Date {
  const fim = new Date(dataFim);
  if (/^\d{4}-\d{2}-\d{2}$/.test(dataFim)) {
    fim.setHours(23, 59, 59, 999);
  }
  return fim;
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
}): WhereOptions {
  const where: WhereOptions = {};

  if (filters.dataInicio || filters.dataFim) {
    const calldateFilter: Record<string | symbol, Date> = {};

    if (filters.dataInicio) {
      calldateFilter[Op.gte] = new Date(filters.dataInicio);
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
    Object.assign(where, {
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
      calldateFilter[Op.gte] = new Date(filters.dataInicio);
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
