import PDFDocument from 'pdfkit';
import { Op, WhereOptions } from 'sequelize';
import { Facilidade, FacilidadeCode } from '../models/Facilidade';

/** Códigos válidos aceitos pelo integrador AGI (expansível). */
export const FACILIDADE_CODES: readonly FacilidadeCode[] = [1, 2];

/** Códigos usados pela Folha de Ponto. */
export const PONTO_CODES: readonly FacilidadeCode[] = [1, 2];

export const FACILIDADE_CODE_LABELS: { [K in FacilidadeCode]: string } = {
  1: 'Entrada',
  2: 'Saída',
};

export interface CreateFacilidadeInput {
  extension?: string;
  code: number;
  uniqueid?: string | null;
}

export interface ListFacilidadesFilters {
  extension?: string;
  codes?: FacilidadeCode[];
  dataInicio?: string;
  dataFim?: string;
  limit?: number;
  offset?: number;
}

export interface FacilidadeDto {
  id: number;
  extension: string;
  code: FacilidadeCode;
  codeLabel: string;
  uniqueid: string | null;
  createdAt: Date;
}

export interface PaginatedFacilidades {
  data: FacilidadeDto[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    page: number;
    totalPages: number;
  };
}

export interface JornadaItem {
  extension: string;
  entradaAt: Date | null;
  saidaAt: Date | null;
  duracaoSegundos: number | null;
  incompleta: boolean;
  motivoIncompleta: string | null;
}

export interface FolhaPontoPdfFilters {
  extension?: string;
  dataInicio: string;
  dataFim: string;
}

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

function httpError(message: string, status: number): Error {
  return Object.assign(new Error(message), { status });
}

function isFacilidadeCode(value: number): value is FacilidadeCode {
  return (FACILIDADE_CODES as readonly number[]).includes(value);
}

function toDto(row: Facilidade): FacilidadeDto {
  const code = row.code as FacilidadeCode;
  return {
    id: row.id,
    extension: row.extension,
    code,
    codeLabel: FACILIDADE_CODE_LABELS[code] ?? String(code),
    uniqueid: row.uniqueid ?? null,
    createdAt: row.createdAt,
  };
}

/** Valida YYYY-MM-DD. */
function isDateOnly(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function dayStart(date: string): string {
  return `${date} 00:00:00`;
}

function dayEnd(date: string): string {
  return `${date} 23:59:59`;
}

function formatDateTimeBr(value: Date | null): string {
  if (!value) return '—';
  return value.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDurationHms(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Pareia entrada (1) → saída (2) por ramal, em ordem cronológica.
 */
export function buildJornadas(rows: FacilidadeDto[]): JornadaItem[] {
  const byExtension = new Map<string, FacilidadeDto[]>();

  for (const row of rows) {
    const list = byExtension.get(row.extension) ?? [];
    list.push(row);
    byExtension.set(row.extension, list);
  }

  const jornadas: JornadaItem[] = [];

  for (const [extension, events] of byExtension) {
    events.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    let openEntrada: FacilidadeDto | null = null;

    for (const event of events) {
      if (event.code === 1) {
        if (openEntrada) {
          jornadas.push({
            extension,
            entradaAt: openEntrada.createdAt,
            saidaAt: null,
            duracaoSegundos: null,
            incompleta: true,
            motivoIncompleta: 'Sem saída',
          });
        }
        openEntrada = event;
        continue;
      }

      if (event.code === 2) {
        if (!openEntrada) {
          jornadas.push({
            extension,
            entradaAt: null,
            saidaAt: event.createdAt,
            duracaoSegundos: null,
            incompleta: true,
            motivoIncompleta: 'Sem entrada',
          });
          continue;
        }

        const duracaoSegundos = Math.max(
          0,
          Math.floor((event.createdAt.getTime() - openEntrada.createdAt.getTime()) / 1000)
        );
        jornadas.push({
          extension,
          entradaAt: openEntrada.createdAt,
          saidaAt: event.createdAt,
          duracaoSegundos,
          incompleta: false,
          motivoIncompleta: null,
        });
        openEntrada = null;
      }
    }

    if (openEntrada) {
      jornadas.push({
        extension,
        entradaAt: openEntrada.createdAt,
        saidaAt: null,
        duracaoSegundos: null,
        incompleta: true,
        motivoIncompleta: 'Sem saída',
      });
    }
  }

  jornadas.sort((a, b) => {
    if (a.extension !== b.extension) return a.extension.localeCompare(b.extension, 'pt-BR');
    const aTime = (a.entradaAt ?? a.saidaAt)?.getTime() ?? 0;
    const bTime = (b.entradaAt ?? b.saidaAt)?.getTime() ?? 0;
    return aTime - bTime;
  });

  return jornadas;
}

export async function createFacilidade(input: CreateFacilidadeInput): Promise<FacilidadeDto> {
  const extension = (input.extension || '').trim();
  if (!extension) {
    throw httpError('O campo extension é obrigatório', 400);
  }
  if (extension.length > 32) {
    throw httpError('extension deve ter no máximo 32 caracteres', 400);
  }

  if (!Number.isFinite(input.code) || !isFacilidadeCode(input.code)) {
    throw httpError(
      `code inválido. Valores aceitos: ${FACILIDADE_CODES.join(', ')}`,
      400
    );
  }

  const uniqueid =
    input.uniqueid === undefined || input.uniqueid === null
      ? null
      : String(input.uniqueid).trim().slice(0, 64) || null;

  const row = await Facilidade.create({
    extension,
    code: input.code,
    uniqueid,
  });

  return toDto(row);
}

export async function listFacilidades(
  filters: ListFacilidadesFilters
): Promise<PaginatedFacilidades> {
  const limit = Math.min(
    Math.max(1, filters.limit ?? DEFAULT_LIMIT),
    MAX_LIMIT
  );
  const offset = Math.max(0, filters.offset ?? 0);

  const where: WhereOptions<Facilidade> = {};

  if (filters.extension?.trim()) {
    where.extension = filters.extension.trim();
  }

  if (filters.codes && filters.codes.length > 0) {
    where.code = { [Op.in]: filters.codes };
  }

  if (filters.dataInicio || filters.dataFim) {
    if (filters.dataInicio && !isDateOnly(filters.dataInicio)) {
      throw httpError('dataInicio deve estar no formato YYYY-MM-DD', 400);
    }
    if (filters.dataFim && !isDateOnly(filters.dataFim)) {
      throw httpError('dataFim deve estar no formato YYYY-MM-DD', 400);
    }
    if (filters.dataInicio && filters.dataFim && filters.dataInicio > filters.dataFim) {
      throw httpError('dataInicio não pode ser maior que dataFim', 400);
    }

    where.createdAt = {
      ...(filters.dataInicio ? { [Op.gte]: dayStart(filters.dataInicio) } : {}),
      ...(filters.dataFim ? { [Op.lte]: dayEnd(filters.dataFim) } : {}),
    };
  }

  const { rows, count } = await Facilidade.findAndCountAll({
    where,
    order: [
      ['created_at', 'ASC'],
      ['id', 'ASC'],
    ],
    limit,
    offset,
  });

  return {
    data: rows.map(toDto),
    pagination: {
      total: count,
      limit,
      offset,
      page: Math.floor(offset / limit) + 1,
      totalPages: Math.max(1, Math.ceil(count / limit)),
    },
  };
}

/** Lista sem paginação (para PDF / jornadas). */
async function listFacilidadesAll(filters: {
  extension?: string;
  codes: FacilidadeCode[];
  dataInicio: string;
  dataFim: string;
}): Promise<FacilidadeDto[]> {
  if (!isDateOnly(filters.dataInicio) || !isDateOnly(filters.dataFim)) {
    throw httpError('dataInicio e dataFim devem estar no formato YYYY-MM-DD', 400);
  }
  if (filters.dataInicio > filters.dataFim) {
    throw httpError('dataInicio não pode ser maior que dataFim', 400);
  }

  const where: WhereOptions<Facilidade> = {
    code: { [Op.in]: filters.codes },
    createdAt: {
      [Op.gte]: dayStart(filters.dataInicio),
      [Op.lte]: dayEnd(filters.dataFim),
    },
  };

  if (filters.extension?.trim()) {
    where.extension = filters.extension.trim();
  }

  const rows = await Facilidade.findAll({
    where,
    order: [
      ['extension', 'ASC'],
      ['created_at', 'ASC'],
      ['id', 'ASC'],
    ],
  });

  return rows.map(toDto);
}

/**
 * Gera PDF da Folha de Ponto (somente codes 1 e 2).
 */
export async function generateFolhaPontoPdf(
  filters: FolhaPontoPdfFilters
): Promise<Buffer> {
  const dataInicio = (filters.dataInicio || '').trim();
  const dataFim = (filters.dataFim || '').trim();
  if (!dataInicio || !dataFim) {
    throw httpError('dataInicio e dataFim são obrigatórios', 400);
  }

  const rows = await listFacilidadesAll({
    extension: filters.extension,
    codes: [...PONTO_CODES],
    dataInicio,
    dataFim,
  });

  const jornadas = buildJornadas(rows);
  const geradoEm = formatDateTimeBr(new Date());
  const filtroRamal = filters.extension?.trim() || 'Todos';

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).text('Folha de Ponto — Operadoras (ramal)', { align: 'left' });
    doc.moveDown(0.4);
    doc.fontSize(10).fillColor('#333');
    doc.text(`Período: ${dataInicio} a ${dataFim}`);
    doc.text(`Ramal: ${filtroRamal}`);
    doc.text(`Gerado em: ${geradoEm}`);
    doc.moveDown(0.8);

    if (jornadas.length === 0) {
      doc.fontSize(11).text('Nenhum registro de ponto no período selecionado.');
      doc.end();
      return;
    }

    const byExtension = new Map<string, JornadaItem[]>();
    for (const j of jornadas) {
      const list = byExtension.get(j.extension) ?? [];
      list.push(j);
      byExtension.set(j.extension, list);
    }

    for (const [extension, items] of byExtension) {
      if (doc.y > 700) doc.addPage();

      doc.fontSize(12).fillColor('#000').text(`Ramal ${extension}`, { underline: true });
      doc.moveDown(0.3);

      doc.fontSize(9).fillColor('#555');
      const colX = { data: 40, entrada: 130, saida: 250, horas: 370, obs: 450 };
      doc.text('Data', colX.data, doc.y, { continued: false });
      const headerY = doc.y - 11;
      doc.text('Entrada', colX.entrada, headerY);
      doc.text('Saída', colX.saida, headerY);
      doc.text('Horas', colX.horas, headerY);
      doc.text('Obs.', colX.obs, headerY);
      doc.moveDown(0.2);
      doc
        .moveTo(40, doc.y)
        .lineTo(555, doc.y)
        .strokeColor('#ccc')
        .stroke();
      doc.moveDown(0.3);

      let totalSegundos = 0;

      for (const item of items) {
        if (doc.y > 750) {
          doc.addPage();
        }

        const refDate = item.entradaAt ?? item.saidaAt;
        const dataStr = refDate
          ? refDate.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
          : '—';
        const entradaStr = item.entradaAt
          ? item.entradaAt.toLocaleTimeString('pt-BR', {
              timeZone: 'America/Sao_Paulo',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          : '—';
        const saidaStr = item.saidaAt
          ? item.saidaAt.toLocaleTimeString('pt-BR', {
              timeZone: 'America/Sao_Paulo',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          : '—';
        const horasStr =
          item.duracaoSegundos !== null ? formatDurationHms(item.duracaoSegundos) : '—';
        const obs = item.incompleta ? item.motivoIncompleta || 'Incompleta' : '';

        if (item.duracaoSegundos !== null) {
          totalSegundos += item.duracaoSegundos;
        }

        const rowY = doc.y;
        doc.fillColor(item.incompleta ? '#a30' : '#000').fontSize(9);
        doc.text(dataStr, colX.data, rowY, { width: 85 });
        doc.text(entradaStr, colX.entrada, rowY, { width: 110 });
        doc.text(saidaStr, colX.saida, rowY, { width: 110 });
        doc.text(horasStr, colX.horas, rowY, { width: 70 });
        doc.text(obs, colX.obs, rowY, { width: 100 });
        doc.moveDown(0.35);
      }

      doc.moveDown(0.2);
      doc
        .fontSize(10)
        .fillColor('#000')
        .text(`Total trabalhado (jornadas fechadas): ${formatDurationHms(totalSegundos)}`, {
          align: 'left',
        });
      doc.moveDown(1);
    }

    doc.end();
  });
}
